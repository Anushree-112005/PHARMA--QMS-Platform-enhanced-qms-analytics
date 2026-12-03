import re
from typing import List, Dict, Any, Tuple

class RerankerService:
    """
    Precision Reranking Engine for Pharmaceutical & Technical RAG.
    
    Evaluates top retrieved candidates from Hybrid Search (PostgreSQL FTS + Vector Embeddings)
    and scores their direct answering power against the specific user question.
    
    Capabilities:
    1. Interrogative Intent Alignment: Matches 'who' with names/roles, 'when' with dates, 
       'where' with locations, 'how much/calculate' with formulas/numbers.
    2. Numerical & Exact Code Density: Rewards exact batch numbers, specs, and limits.
    3. Metadata-Informed Ranking: Prioritizes APPROVED documents over superseded versions.
    4. Calibrated Relevance Scoring: Scales final scores for confidence estimation.
    """
    
    def __init__(self):
        pass

    def rerank(
        self,
        query: str,
        candidates: List[Dict[str, Any]],
        top_k: int = 5
    ) -> List[Dict[str, Any]]:
        """
        Reranks candidates based on question-passage cross-relevance.
        Each candidate in `candidates` is expected to have:
        - "chunk": DocumentChunk model
        - "rrf_score": float
        """
        if not candidates:
            return []

        q_lower = query.lower()
        q_tokens = set(re.findall(r'\b[a-zA-Z0-9_\-]{2,}\b', q_lower))
        code_tokens = set(re.findall(r'\b[A-Za-z0-9]+-[A-Za-z0-9\-]+\b', query))

        # Detect intent target
        is_who = any(w in q_tokens for w in ["who", "whom", "analyst", "approver", "person", "author", "candidate"])
        is_when = any(w in q_tokens for w in ["when", "date", "year", "month", "time"])
        is_where = any(w in q_tokens for w in ["where", "country", "location", "place", "state", "city", "address", "native"])
        is_calc = any(w in q_tokens for w in ["calculate", "formula", "interest", "loan", "percent", "percentage", "rate", "%"])
        is_spec = any(w in q_tokens for w in ["limit", "specification", "acceptance", "outside", "complies", "result", "oos"])
        is_tech = any(w in q_tokens for w in ["techstack", "stack", "technology", "technologies", "architecture", "framework"])

        # Target subject presence (including uppercase acronyms like AI, SOS, BFSI)
        NON_ENTITY_WORDS = {
            'who', 'what', 'where', 'when', 'why', 'how', 'which', 'whose', 'whom',
            'can', 'could', 'would', 'should', 'will', 'shall', 'may', 'might', 'must',
            'is', 'are', 'was', 'were', 'be', 'being', 'been', 'do', 'does', 'did', 'done',
            'have', 'has', 'had', 'having',
            'tell', 'give', 'show', 'list', 'explain', 'describe', 'provide', 'summarize',
            'review', 'find', 'search', 'check', 'get', 'identify', 'analyze', 'detail',
            'state', 'name', 'mention', 'outline', 'highlight', 'display', 'generate', 'discuss',
            'the', 'this', 'that', 'these', 'those', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'by',
            'with', 'from', 'about', 'as', 'into', 'like', 'through', 'after', 'over', 'between', 'out',
            'you', 'your', 'yours', 'me', 'my', 'mine', 'we', 'our', 'us', 'they', 'them', 'their',
            'it', 'its', 'he', 'him', 'his', 'she', 'her', 'hers',
            'there', 'here', 'any', 'all', 'some', 'none', 'each', 'every', 'both', 'few', 'more', 'most',
            'project', 'projects', 'company', 'companies', 'document', 'documents', 'file', 'files',
            'system', 'platform', 'architecture', 'workflow', 'process', 'overview', 'details', 'information',
            'requirements', 'specifications', 'candidate', 'person', 'profile', 'summary', 'experience',
            'education', 'skills', 'technical', 'technology', 'technologies', 'techstack', 'stack',
            'module', 'modules', 'table', 'records', 'data', 'database', 'frontend', 'backend',
            'proposed', 'mentioned', 'used', 'working', 'worked', 'developed', 'key', 'main', 'core',
            'role', 'lead', 'intern', 'engineer', 'developer', 'manager', 'author', 'title'
        }
        query_words = query.strip().split()
        first_word = query_words[0].lower() if query_words else ""
        cap_words = re.findall(r'\b([A-Z][a-zA-Z0-9_\-]+)\b', query)

        named_targets = []
        for w in cap_words:
            w_low = w.lower()
            if w_low in NON_ENTITY_WORDS or len(w) <= 1:
                continue
            if w_low == first_word and len(query_words) > 1 and not (query_words[1][0].isupper() if query_words[1] else False):
                continue
            named_targets.append(w_low)

        # Check if any candidate matches the target entity
        has_any_target_match = False
        if named_targets:
            has_any_target_match = any(
                any(t in item["chunk"].file_name.lower() or t in item["chunk"].content.lower() for t in named_targets)
                for item in candidates
            )

        scored: List[Tuple[float, Dict[str, Any]]] = []

        for item in candidates:
            chunk = item["chunk"]
            base_score = item.get("rrf_score", 0.01)
            content = chunk.content
            c_lower = content.lower()

            multiplier = 1.0

            # Target entity alignment in content and document title
            if named_targets:
                in_content = any(t in c_lower for t in named_targets)
                in_file = any(t in chunk.file_name.lower() for t in named_targets)
                if in_file:
                    multiplier += 3.5
                elif in_content:
                    multiplier += 2.0
                elif has_any_target_match:
                    # Deprioritize unrelated documents when matching documents exist
                    multiplier *= 0.1

            # Technical stack section prioritization
            if is_tech:
                if any(k in c_lower for k in ["recommended technology stack", "final recommended stack", "architecture", "frontend", "backend"]):
                    multiplier += 1.8

            # 1. Exact code / identifier boost
            for code in code_tokens:
                if code.lower() in c_lower:
                    multiplier += 0.8

            # 2. Intent target alignments
            if is_who:
                # Look for signs of person names, approvers, analysts
                if any(k in c_lower for k in ["analysed by", "approved by", "author", "name", "candidate", "signed by", "head of"]):
                    multiplier += 0.5
            if is_when:
                # Look for dates
                if re.search(r'\b\d{1,2}-[A-Za-z]{3}-\d{4}\b|\b\d{4}-\d{2}-\d{2}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+\d{4}\b', c_lower):
                    multiplier += 0.5
            if is_where:
                if any(k in c_lower for k in ["country", "location", "india", "address", "state", "city", "place of"]):
                    multiplier += 0.6
            if is_calc:
                if any(k in c_lower for k in ["%", "percent", "interest", "formula", "principal", "rate", "calculate", "rupees", "inr"]):
                    multiplier += 0.6
            if is_spec:
                if any(k in c_lower for k in ["specification", "limit", "acceptance", "complies", "nmt", "nlt", "result", "d50"]):
                    multiplier += 0.6

            # 3. Document Approval Status weighting
            status = getattr(chunk, "approval_status", "") or ""
            if status.upper() == "APPROVED":
                multiplier += 0.2
            elif status.upper() in ["SUPERSEDED", "OBSOLETE"]:
                multiplier *= 0.5

            # 4. Token overlap density
            c_tokens = set(re.findall(r'\b[a-zA-Z0-9_\-]{2,}\b', c_lower))
            common = q_tokens.intersection(c_tokens)
            overlap_ratio = len(common) / max(1, len(q_tokens))
            multiplier += (overlap_ratio * 0.5)

            final_score = base_score * multiplier
            scored.append((final_score, {
                **item,
                "rerank_score": final_score,
                "relevance_score": min(0.99, max(0.60, round(final_score * 35.0, 2)))
            }))

        scored.sort(key=lambda x: x[0], reverse=True)
        
        # Round-robin interleave across distinct documents for comparison queries
        is_comp = bool(re.search(r'\b(compare|comparison|differents?|differences?|versus|vs\.?|contrast|between)\b', q_lower))
        distinct_docs = list(dict.fromkeys(item["chunk"].document_id for _, item in scored))
        if is_comp and len(distinct_docs) >= 2:
            doc_buckets: Dict[Any, List[Dict[str, Any]]] = {did: [] for did in distinct_docs}
            for _, item in scored:
                doc_buckets[item["chunk"].document_id].append(item)
            max_d = max(len(b) for b in doc_buckets.values()) if doc_buckets else 0
            interleaved = []
            for depth in range(max_d):
                for did in distinct_docs:
                    if depth < len(doc_buckets[did]):
                        interleaved.append(doc_buckets[did][depth])
            return interleaved[:top_k]

        return [item for _, item in scored[:top_k]]

reranker_service = RerankerService()
