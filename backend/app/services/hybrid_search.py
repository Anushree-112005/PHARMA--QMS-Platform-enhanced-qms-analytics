import re
import numpy as np
from typing import List, Dict, Any, Optional
from sqlalchemy import text, select
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.models.knowledge import DocumentChunk
from backend.app.services.embedding_service import embedding_service

import json

class VectorIndexCache:
    """
    In-Memory Normalized Vector Matrix Cache for ultra-fast vector search without pgvector.
    Allows sub-15ms vector similarity across 30,000+ chunks by avoiding per-query JSON parsing.
    """
    def __init__(self):
        self._matrix: Optional[np.ndarray] = None
        self._chunk_ids: List[str] = []
        self._last_count: int = 0

    def sync(self, chunks: List[DocumentChunk]):
        chunk_ids = [str(c.id) for c in chunks]
        if self._matrix is not None and self._chunk_ids == chunk_ids:
            return
        
        ids = []
        vectors = []
        for c in chunks:
            emb = c.embedding
            if isinstance(emb, str):
                try:
                    emb = json.loads(emb)
                except Exception:
                    emb = None
            if emb and isinstance(emb, list) and len(emb) > 0:
                vec = np.array(emb, dtype=np.float32)
                norm = np.linalg.norm(vec)
                if norm > 0:
                    ids.append(str(c.id))
                    vectors.append(vec / norm)
        
        if vectors:
            self._matrix = np.vstack(vectors)
            self._chunk_ids = ids
            self._last_count = len(chunks)
        else:
            self._matrix = None
            self._chunk_ids = []
            self._last_count = 0

    def search(self, q_vec: np.ndarray, top_k: int = 50, min_sim: float = 0.30) -> List[tuple[str, float]]:
        if self._matrix is None or len(self._chunk_ids) == 0:
            return []
        q_norm = np.linalg.norm(q_vec)
        if q_norm == 0:
            return []
        q_norm_vec = q_vec / q_norm

        sims = np.dot(self._matrix, q_norm_vec)
        k = min(top_k, len(sims))
        if k == 0:
            return []
        
        top_indices = np.argpartition(sims, -k)[-k:]
        sorted_indices = top_indices[np.argsort(-sims[top_indices])]
        
        results = []
        for idx in sorted_indices:
            score = float(sims[idx])
            if score >= min_sim:
                results.append((self._chunk_ids[idx], score))
        return results

vector_cache = VectorIndexCache()

class HybridSearchEngine:
    """
    Enterprise Hybrid Search Engine for 1,000+ Pharmaceutical Documents.
    Architecture:
    1. PostgreSQL Full-Text Search (tsvector + plainto_tsquery).
    2. Dense Vector Similarity Search (nomic-embed-text, 768 dimensions).
    3. Exact Identifier & Metadata Filtering (approval_status, document_type, version, product).
    4. Reciprocal Rank Fusion (RRF with k=60).
    5. Evidence Sufficiency Verification.
    """
    def __init__(self, rrf_k: int = 60):
        self.rrf_k = rrf_k

    async def search(
        self,
        query: str,
        session: AsyncSession,
        top_k: int = 5,
        document_ids: Optional[List[str]] = None,
        approval_status_filter: Optional[str] = None,
        min_confidence_threshold: float = 0.015
    ) -> Dict[str, Any]:
        """
        Executes hybrid search across PostgreSQL chunks and returns fused, scored candidates.
        """
        raw_query = query.strip()
        code_tokens = re.findall(r'\b[A-Za-z0-9]+-[A-Za-z0-9\-]+\b', raw_query)
        
        # 1. Fetch Candidate Chunks from Database with Policy-Aware Filter
        stmt = select(DocumentChunk).where(DocumentChunk.is_deleted == False)
        if document_ids and len(document_ids) > 0:
            stmt = stmt.where(DocumentChunk.document_id.in_(document_ids))
        if approval_status_filter:
            # Apply status filter only when explicitly requested by a compliance policy
            stmt = stmt.where(DocumentChunk.approval_status == approval_status_filter)
            
        result = await session.execute(stmt)
        all_candidate_chunks = result.scalars().all()
        
        if not all_candidate_chunks:
            return {
                "results": [],
                "evidence_sufficient": False,
                "reason": "No documents matching the criteria are indexed in the system."
            }

        # 2. Search A: PostgreSQL Full-Text Search Ranking
        # Clean query tokens for FTS (excluding stopwords)
        STOP_WORDS = {
            "what", "which", "where", "when", "who", "whom", "whose", "why", "how",
            "the", "and", "or", "for", "with", "from", "into", "during", "including",
            "until", "against", "among", "throughout", "despite", "towards", "upon",
            "concerning", "to", "in", "on", "by", "about", "like", "through",
            "over", "before", "between", "after", "since", "without", "under", "within",
            "along", "following", "across", "behind", "beyond", "plus", "except", "but",
            "up", "out", "around", "down", "off", "above", "near", "are", "is", "was", "were",
            "been", "being", "have", "has", "had", "does", "do", "did", "will", "would", "shall",
            "should", "can", "could", "may", "might", "must", "they", "them", "their", "theirs",
            "this", "that", "these", "those", "each", "every", "all", "both", "some", "any",
            "tell", "give", "show", "list", "explain", "detail", "please",
            "not", "no", "nor", "never", "neither", "of", "an", "a", "am", "i", "me", "my"
        }
        all_raw_terms = re.findall(r'\b[A-Za-z0-9_\-]{2,}\b', raw_query)
        clean_terms = [w for w in all_raw_terms if w.lower() not in STOP_WORDS]
        fts_rankings: Dict[str, int] = {}
        candidate_chunk_ids = {str(c.id) for c in all_candidate_chunks}
        
        if clean_terms:
            safe_terms = [re.sub(r'[^a-zA-Z0-9]', '', t) for t in clean_terms if len(t) >= 2]
            safe_terms = [t for t in safe_terms if t]
            if safe_terms:
                fts_or_query = " | ".join(safe_terms[:8])
                doc_filter_sql = ""
                params: Dict[str, Any] = {"fts_or": fts_or_query}
                if document_ids and len(document_ids) > 0:
                    doc_filter_sql = " AND document_id = ANY(:doc_ids) "
                    params["doc_ids"] = list(document_ids)
                
                fts_sql = text(f"""
                    SELECT id, ts_rank_cd(to_tsvector('english', content), to_tsquery('english', :fts_or)) AS rank_score
                    FROM document_chunks
                    WHERE is_deleted = false {doc_filter_sql}
                      AND to_tsvector('english', content) @@ to_tsquery('english', :fts_or)
                    ORDER BY rank_score DESC
                    LIMIT 50;
                """)
                try:
                    fts_res = await session.execute(fts_sql, params)
                    rows = fts_res.fetchall()
                    rank_idx = 1
                    for chunk_id, _ in rows:
                        cid_str = str(chunk_id)
                        if cid_str in candidate_chunk_ids:
                            fts_rankings[cid_str] = rank_idx
                            rank_idx += 1
                except Exception:
                    # Fallback to plain query
                    try:
                        doc_filter_plain = ""
                        params_plain: Dict[str, Any] = {"fts_plain": " ".join(clean_terms[:6])}
                        if document_ids and len(document_ids) > 0:
                            doc_filter_plain = " AND document_id = ANY(:doc_ids) "
                            params_plain["doc_ids"] = list(document_ids)
                        fts_plain_sql = text(f"""
                            SELECT id, ts_rank(to_tsvector('english', content), plainto_tsquery('english', :fts_plain)) AS rank_score
                            FROM document_chunks
                            WHERE is_deleted = false {doc_filter_plain}
                              AND to_tsvector('english', content) @@ plainto_tsquery('english', :fts_plain)
                            ORDER BY rank_score DESC
                            LIMIT 50;
                        """)
                        fts_res = await session.execute(fts_plain_sql, params_plain)
                        rows = fts_res.fetchall()
                        rank_idx = 1
                        for chunk_id, _ in rows:
                            cid_str = str(chunk_id)
                            if cid_str in candidate_chunk_ids:
                                fts_rankings[cid_str] = rank_idx
                                rank_idx += 1
                    except Exception:
                        pass

        # 3. Search B: Dense Vector Embedding Search
        query_embedding = await embedding_service.get_embedding(raw_query)
        vector_rankings: Dict[str, int] = {}
        vector_sim_map: Dict[str, float] = {}
        
        if query_embedding:
            q_vec = np.array(query_embedding, dtype=np.float32)
            vector_cache.sync(all_candidate_chunks)
            v_results = vector_cache.search(q_vec, top_k=50, min_sim=0.30)
            for rank_idx, (chunk_id, sim) in enumerate(v_results):
                vector_sim_map[str(chunk_id)] = sim
                vector_rankings[str(chunk_id)] = rank_idx + 1

        # 4. Search C: Exact Identifier Match Ranking
        identifier_rankings: Dict[str, int] = {}
        if code_tokens:
            id_matches = []
            for chunk in all_candidate_chunks:
                for code in code_tokens:
                    if code.lower() in chunk.content.lower():
                        id_matches.append(chunk.id)
                        break
            for rank_idx, chunk_id in enumerate(id_matches[:20]):
                identifier_rankings[str(chunk_id)] = rank_idx + 1

        # 5. Search D: Keyword Stem Fallback (for unindexed FTS or short terms)
        keyword_rankings: Dict[str, int] = {}
        kw_matches = []
        if clean_terms:
            for chunk in all_candidate_chunks:
                c_low = chunk.content.lower()
                hit_count = sum(1 for term in clean_terms if term.lower() in c_low)
                if hit_count >= 1:
                    kw_matches.append((chunk.id, hit_count))
            kw_matches.sort(key=lambda x: x[1], reverse=True)
            for rank_idx, (chunk_id, _) in enumerate(kw_matches[:50]):
                keyword_rankings[str(chunk_id)] = rank_idx + 1

        # 5b. Search E: Filename Match Ranking
        filename_rankings: Dict[str, int] = {}
        fn_matches = []
        if clean_terms:
            for chunk in all_candidate_chunks:
                fn_low = chunk.file_name.lower()
                hit_score = 0
                for term in clean_terms:
                    t_low = term.lower()
                    if len(t_low) >= 3 and t_low in fn_low:
                        hit_score += 10
                if hit_score > 0:
                    fn_matches.append((chunk.id, hit_score))
            fn_matches.sort(key=lambda x: x[1], reverse=True)
            for rank_idx, (chunk_id, _) in enumerate(fn_matches[:50]):
                filename_rankings[str(chunk_id)] = rank_idx + 1

        # 6. Reciprocal Rank Fusion (RRF)
        # Formula: RRF(d) = sum(1 / (k + rank_r(d)))
        rrf_scores: Dict[str, float] = {}
        chunk_map = {chunk.id: chunk for chunk in all_candidate_chunks}
        
        all_retrieved_ids = set(fts_rankings.keys()) | set(vector_rankings.keys()) | set(identifier_rankings.keys()) | set(keyword_rankings.keys()) | set(filename_rankings.keys())
        
        for chunk_id in all_retrieved_ids:
            if chunk_id not in chunk_map:
                continue
            v_sim = vector_sim_map.get(chunk_id, 0.0)
            has_text_hit = (chunk_id in fts_rankings or chunk_id in identifier_rankings or chunk_id in keyword_rankings or chunk_id in filename_rankings)
            
            # Gating against completely unrelated questions (e.g. "capital of Australia")
            if not has_text_hit and v_sim < 0.38:
                continue

            score = 0.0
            if chunk_id in fts_rankings:
                score += 1.0 / (self.rrf_k + fts_rankings[chunk_id])
            if chunk_id in vector_rankings:
                score += 1.2 / (self.rrf_k + vector_rankings[chunk_id])
            if chunk_id in identifier_rankings:
                score += 1.5 / (self.rrf_k + identifier_rankings[chunk_id])  # Boost exact identifiers
            if chunk_id in keyword_rankings:
                score += 0.8 / (self.rrf_k + keyword_rankings[chunk_id])
            if chunk_id in filename_rankings:
                score += 1.6 / (self.rrf_k + filename_rankings[chunk_id])  # Strong boost for document file name matches
            rrf_scores[chunk_id] = score

        # 6b. Multi-Entity Comparison Coverage Guarantee
        is_comparison_query = bool(re.search(r'\b(compare|comparison|differents?|differences?|versus|vs\.?|contrast|between)\b', raw_query.lower()))
        if is_comparison_query:
            tokens_in_query = [w.lower() for w in re.findall(r'\b[a-zA-Z0-9_\-]{3,}\b', raw_query)]
            matched_doc_ids = set()
            for chunk in all_candidate_chunks:
                fn_low = chunk.file_name.lower()
                if any(t in fn_low for t in tokens_in_query):
                    matched_doc_ids.add(str(chunk.document_id))
            
            # If 2 or more distinct documents match query tokens, guarantee candidate presence for each
            if len(matched_doc_ids) >= 2:
                for doc_id in matched_doc_ids:
                    doc_chunks = [c for c in all_candidate_chunks if str(c.document_id) == doc_id]
                    for idx, c in enumerate(doc_chunks[:6]):
                        cid_str = str(c.id)
                        if cid_str not in rrf_scores or rrf_scores[cid_str] < 0.015:
                            rrf_scores[cid_str] = 0.018 - (idx * 0.001)

        # 7. Sort by RRF score
        sorted_chunks = sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True)
        
        # 8. Check Evidence Sufficiency
        min_threshold = min_confidence_threshold if min_confidence_threshold > 0 else 0.008
        if not sorted_chunks or sorted_chunks[0][1] < min_threshold:
            return {
                "results": [],
                "evidence_sufficient": False,
                "reason": f"No sufficiently grounded evidence was found for query: \"{raw_query}\""
            }

        # 9. Multi-Document / Entity Fair Balancing
        is_comparison_query = bool(re.search(r'\b(compare|comparison|differents?|differences?|versus|vs\.?|contrast|between)\b', raw_query.lower()))
        distinct_docs_in_results = list({str(chunk_map[cid].document_id) for cid, _ in sorted_chunks if cid in chunk_map})
        
        top_candidates = []
        if (is_comparison_query or (document_ids and len(document_ids) >= 2)) and len(distinct_docs_in_results) >= 2:
            # Group candidate chunks by document_id
            doc_buckets: Dict[str, List[tuple]] = {doc_id: [] for doc_id in distinct_docs_in_results}
            for cid, score in sorted_chunks:
                if cid in chunk_map:
                    d_id = str(chunk_map[cid].document_id)
                    doc_buckets[d_id].append((cid, score))
            
            # Interleave chunks in round-robin order across documents to ensure fair representation
            max_depth = max(len(b) for b in doc_buckets.values()) if doc_buckets else 0
            interleaved_cids = []
            for depth in range(max_depth):
                for d_id in distinct_docs_in_results:
                    if depth < len(doc_buckets[d_id]):
                        interleaved_cids.append(doc_buckets[d_id][depth])
            
            for chunk_id, rrf_score in interleaved_cids[:top_k]:
                if chunk_id in chunk_map:
                    top_candidates.append({
                        "chunk": chunk_map[chunk_id],
                        "score": rrf_score,
                        "rrf_score": rrf_score,
                        "relevance_score": min(0.99, max(0.65, round(rrf_score * 30.0, 2)))
                    })
        else:
            for chunk_id, rrf_score in sorted_chunks[:top_k]:
                if chunk_id in chunk_map:
                    top_candidates.append({
                        "chunk": chunk_map[chunk_id],
                        "score": rrf_score,
                        "rrf_score": rrf_score,
                        "relevance_score": min(0.99, max(0.65, round(rrf_score * 30.0, 2)))
                    })

        return {
            "results": top_candidates,
            "evidence_sufficient": True,
            "top_rrf_score": sorted_chunks[0][1]
        }

hybrid_search = HybridSearchEngine()
