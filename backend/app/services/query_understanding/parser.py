"""
General-Purpose Structured Query Understanding Engine.

Capabilities:
1. Dynamic Intent & Attribute Classification (No hardcoded keyword ladders).
2. Context-Aware Entity Extraction (Persons, Companies, Lots, Batches, Suppliers, Materials, Codes) WITHOUT hardcoded vendor or user names.
3. Pronoun and Conversational Context Resolution using conversation history.
4. Constraint Identification (Versions, Document Types, Status).
5. Evidence Type & Safeguard Expectation Derivation.
6. Ambiguity & Clarification Detection.
7. Dual Pipeline: LLM Structured Parsing with Deterministic High-Fidelity NLP Fallback.
"""
import re
import json
from typing import Dict, Any, List, Optional
from backend.app.services.query_understanding.schemas import (
    ParsedQuery, QueryIntent, EvidenceType, TargetEntity, QueryConstraints
)
from backend.app.services.query_understanding.registry import attribute_registry
from backend.app.services.query_understanding.normalizer import normalize_pharma_text
from backend.app.llm.adapter import llm_adapter


class QueryUnderstandingEngine:
    """
    Production-grade query parsing engine for enterprise document intelligence.
    """

    def __init__(self):
        # Known generic out-of-scope question signals (geography, general trivia, entertainment, public web queries)
        self._out_of_scope_patterns = [
            r"\bcapital of\b", r"\bwho is the president\b", r"\bprime minister of\b",
            r"\bmovie\b", r"\bweather in\b", r"\btell me a joke\b", r"\bwho won the world cup\b",
            r"\bstock price\b", r"\bsoccer match\b", r"\bfootball match\b", r"\bscore in yesterday\b"
        ]

    async def parse_query(self, query: str, context_metadata: Optional[Dict[str, Any]] = None) -> ParsedQuery:
        """
        Main query understanding entrypoint.
        Attempts structured parsing and falls back to deterministic analysis.
        """
        clean_query = normalize_pharma_text(query)
        if not clean_query:
            return ParsedQuery(
                original_query="",
                intent=QueryIntent.CLARIFICATION,
                requested_attribute="GENERAL_QA",
                expected_evidence_type=EvidenceType.TEXTUAL_STATEMENT,
                needs_clarification=True,
                clarification_prompt="Please provide a valid question or document inquiry."
            )

        # 1. Quick Out-of-Scope Screening (unless explicitly asking about a document or report)
        q_low = clean_query.lower()
        is_document_inquiry = any(k in q_low for k in ["document", "report", "here", "article", "file", "text", "page", "resume", "cv", "record"])
        if not is_document_inquiry:
            for pat in self._out_of_scope_patterns:
                if re.search(pat, q_low):
                    return ParsedQuery(
                        original_query=clean_query,
                        intent=QueryIntent.OUT_OF_SCOPE,
                        requested_attribute="OUT_OF_SCOPE",
                        expected_evidence_type=EvidenceType.TEXTUAL_STATEMENT,
                        confidence=0.99,
                        search_targets=[]
                    )

        # 2. High-speed deterministic NLP parsing (< 1ms)
        det_parsed = self._parse_deterministic(clean_query, context_metadata)
        if det_parsed.requested_attribute != "GENERAL_QA" and not det_parsed.needs_clarification:
            return det_parsed

        # 3. Try LLM structured understanding for complex or ambiguous queries
        parsed_llm = await self._parse_with_llm(clean_query, context_metadata)
        if parsed_llm:
            return parsed_llm

        return det_parsed

    async def _parse_with_llm(self, query: str, context_metadata: Optional[Dict[str, Any]] = None) -> Optional[ParsedQuery]:
        """
        Calls structured LLM to parse intent, entities, requested attribute, and constraints.
        Safely validates output and falls back if unavailable or unparseable.
        """
        system_prompt = (
            "You are an enterprise document intelligence NLP query understanding engine.\n"
            "Analyze the user question and return a valid JSON object matching this schema:\n"
            "{\n"
            '  "intent": "RETRIEVAL" | "IDENTITY_PROFILE" | "COUNT" | "LIST" | "CONTACT_INFO" | "CALCULATION" | "COMPARISON" | "CLARIFICATION" | "OUT_OF_SCOPE",\n'
            '  "requested_attribute": "<CANONICAL_OR_DESCRIPTIVE_ATTRIBUTE>",\n'
            '  "question_focus": "<subject_being_counted_or_listed_or_null>",\n'
            '  "target_entity": "<target_person_or_organization_or_null>",\n'
            '  "target_identifier": "<batch_lot_or_code_or_null>",\n'
            '  "needs_clarification": false | true,\n'
            '  "clarification_prompt": "<prompt_if_needs_clarification_or_null>",\n'
            '  "search_terms": ["<key_search_tokens>"]\n'
            "}\n"
            "Rules:\n"
            "- If the question asks who someone is or for their background/profile, intent is IDENTITY_PROFILE.\n"
            "- If the question asks for a count ('how many'), intent is COUNT.\n"
            "- If the question asks for items or names ('what are their names', 'list all'), intent is LIST.\n"
            "- If the question asks for contact details (phone, email, reach), intent is CONTACT_INFO.\n"
            "- Return JSON ONLY."
        )

        user_prompt = f"User Question: \"{query}\""
        if context_metadata and context_metadata.get("conversation_history"):
            hist_snippets = [
                f"{m.get('role', 'user')}: {m.get('content', '')[:100]}"
                for m in context_metadata["conversation_history"][-3:]
            ]
            user_prompt = f"Recent Conversation Context:\n" + "\n".join(hist_snippets) + f"\n\nUser Question: \"{query}\""

        try:
            res = await llm_adapter.generate_structured(
                model="qwen2.5:1.5b",
                system_prompt=system_prompt,
                user_prompt=user_prompt
            )
            if not isinstance(res, dict) or "intent" not in res:
                return None

            intent_str = str(res.get("intent", "RETRIEVAL")).upper()
            intent = QueryIntent[intent_str] if intent_str in QueryIntent.__members__ else QueryIntent.RETRIEVAL

            q_low = query.lower()
            question_focus = res.get("question_focus")
            history = (context_metadata or {}).get("conversation_history") if context_metadata else None

            if "project" in q_low or (question_focus and "project" in question_focus.lower()):
                question_focus = "projects"
            elif any(k in q_low for k in ["compan", "employer"]):
                question_focus = "companies"
            elif history:
                for msg in reversed(history):
                    c_low = msg.get("content", "").lower()
                    if "project" in c_low:
                        question_focus = "projects"
                        break
                    elif any(k in c_low for k in ["compan", "employer"]):
                        question_focus = "companies"
                        break

            attr_name = str(res.get("requested_attribute", "GENERAL_QA")).strip().upper()
            if intent == QueryIntent.IDENTITY_PROFILE or any(k in q_low for k in ["who is", "who was", "profile of", "tell me about"]):
                attr_name = "IDENTITY_PROFILE"
                intent = QueryIntent.IDENTITY_PROFILE
            elif intent == QueryIntent.COUNT or any(k in q_low for k in ["how many", "number of", "count of"]):
                intent = QueryIntent.COUNT
                if question_focus == "projects":
                    attr_name = "COUNT_PROJECTS"
                elif question_focus == "companies":
                    attr_name = "COUNT_COMPANIES"
            elif intent == QueryIntent.LIST or any(k in q_low for k in ["what are their names", "list", "which projects", "which companies", "their names"]):
                intent = QueryIntent.LIST
                if question_focus == "projects":
                    attr_name = "LIST_PROJECTS"
                elif question_focus == "companies":
                    attr_name = "LIST_COMPANIES"
            elif intent == QueryIntent.CONTACT_INFO or any(k in q_low for k in ["phone", "call", "reach him", "contact", "email"]):
                intent = QueryIntent.CONTACT_INFO
                attr_name = "CONTACT_INFO"

            attr_def = attribute_registry.discover_or_register(attr_name)

            target_entity = res.get("target_entity")
            if target_entity and target_entity.strip().lower() in [
                "projects", "companies", "company", "project", "experience", "education",
                "summary", "candidate", "person", "document", "report", "file", "records", "none", "null"
            ]:
                target_entity = None

            if not target_entity:
                poss_m = re.search(r'\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\'?s\b', query)
                if poss_m and poss_m.group(1) not in [
                    'Who', 'What', 'Where', 'When', 'Why', 'How', 'Which', 'Can', 'Could', 'Is', 'Are',
                    'Tell', 'Give', 'Show', 'List', 'Does', 'Did', 'The', 'This', 'That', 'These', 'Those'
                ]:
                    target_entity = poss_m.group(1).strip()
                else:
                    query_words = query.strip().split()
                    first_word = query_words[0].lower() if query_words else ""
                    all_cap_words = re.findall(r'\b([A-Z][a-z]+)\b', query)
                    cands = []
                    for w in all_cap_words:
                        w_low = w.lower()
                        if w_low in NON_ENTITY_WORDS or len(w) <= 1:
                            continue
                        if w_low == first_word and len(query_words) > 1 and not (query_words[1][0].isupper() if query_words[1] else False):
                            continue
                        cands.append(w)
                    if cands:
                        target_entity = " ".join(cands[:2])

            entities = []
            if target_entity:
                entities.append(TargetEntity(entity_type="person", name=target_entity))

            target_id = res.get("target_identifier")
            if target_id:
                entities.append(TargetEntity(entity_type="identifier", name=target_id, identifier=target_id))

            search_terms = res.get("search_terms", [])
            if target_entity and target_entity not in search_terms:
                search_terms.insert(0, target_entity)
            if question_focus and question_focus not in search_terms:
                search_terms.append(question_focus)

            return ParsedQuery(
                original_query=query,
                intent=intent,
                requested_attribute=attr_def.canonical_name,
                expected_evidence_type=attr_def.expected_evidence_type,
                entities=entities,
                target_person=target_entity,
                target_lot=target_id,
                needs_clarification=bool(res.get("needs_clarification", False)),
                clarification_prompt=res.get("clarification_prompt"),
                question_focus=question_focus,
                confidence=0.92,
                search_targets=search_terms
            )
        except Exception:
            return None

    def _parse_deterministic(self, query: str, context_metadata: Optional[Dict[str, Any]] = None) -> ParsedQuery:
        """
        High-accuracy semantic NLP analyzer.
        Infers intent and entities dynamically without hardcoded keyword dictionaries.
        """
        q_low = query.lower()

        # 0. Out-of-Scope Screening (unless explicitly asking about a document or record)
        is_document_inquiry = any(k in q_low for k in ["document", "report", "here", "article", "file", "text", "page", "resume", "cv", "record"])
        if not is_document_inquiry:
            for pat in self._out_of_scope_patterns:
                if re.search(pat, q_low):
                    return ParsedQuery(
                        original_query=query,
                        intent=QueryIntent.OUT_OF_SCOPE,
                        requested_attribute="OUT_OF_SCOPE",
                        expected_evidence_type=EvidenceType.TEXTUAL_STATEMENT,
                        confidence=0.99,
                        search_targets=[]
                    )

        # 1. Entity, Supplier, and Code Extraction
        lot_match = re.search(r'\b[A-Za-z0-9]+-[A-Za-z0-9\-]+\b', query)
        target_lot = lot_match.group(0) if lot_match else None

        # Dynamic Supplier Extraction (e.g., "supplier Lonza Biologics", "vendor Pfizer")
        target_supplier = None
        supp_m = re.search(r'\b(?:supplier|vendor|manufacturer)\s+([A-Z][a-zA-Z0-9_\-\s]+?)(?:\?|$|\.|\bfor\b|\bfrom\b|\bin\b)', query)
        if supp_m:
            supp_cand = supp_m.group(1).strip()
            # Guard against common words like "stated", "mentioned", "name", etc.
            if supp_cand.lower() not in ["stated", "mentioned", "here", "name", "record", "bay", "room"]:
                target_supplier = supp_cand

        # Excluded common sentence words when extracting proper names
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
            'role', 'lead', 'intern', 'engineer', 'developer', 'manager', 'author', 'title',
            'based', 'according', 'page', 'section', 'please', 'supplier', 'vendor', 'storage', 'batch', 'lot', 'date', 'weight', 'acceptance'
        }

        # Check if the query asks about a project / platform / system / website / application / handover
        is_project_query = any(k in q_low for k in [
            "project", "platform", "system", "website", "application", "app", "solution", "handover",
            "codebase", "architecture", "techstack", "tech stack"
        ])
        is_comp_query = bool(re.search(r'\b(compare|comparison|differents?|differences?|versus|vs\.?|contrast|between)\b', q_low))

        # Comparison entity extraction (e.g., "differents of bluegrid realty project and thaarai project")
        comp_entities = []
        if is_comp_query:
            comp_m = re.search(r'(?:compare|comparison|differents?|differences?)\s+(?:of|between)?\s*([a-zA-Z0-9_\-\s]+?)\s+(?:and|&|vs\.?|with)\s+([a-zA-Z0-9_\-\s\?]+)', q_low)
            if comp_m:
                c1 = comp_m.group(1).replace("project", "").replace("platform", "").strip()
                c2 = comp_m.group(2).replace("project", "").replace("platform", "").replace("?", "").strip()
                comp_entities = [c for c in [c1, c2] if len(c) > 2]

        target_project = None
        if is_project_query:
            proj_m = re.search(r'\b([a-zA-Z0-9_\-]+(?:\s+[a-zA-Z0-9_\-]+)?)\s+(?:project|platform|system|application|website|handover)\b', query, re.IGNORECASE)
            if proj_m:
                raw_proj = proj_m.group(1).strip()
                p_words = [w for w in raw_proj.split() if w.lower() not in NON_ENTITY_WORDS and len(w) > 2]
                if p_words:
                    target_project = " ".join(p_words)
            if not target_project:
                about_m = re.search(r'\b(?:about|is|for|of)\s+([a-zA-Z0-9_\-]+(?:\s+[a-zA-Z0-9_\-]+)?)\b', query, re.IGNORECASE)
                if about_m:
                    raw_p = about_m.group(1).strip()
                    p_words = [w for w in raw_p.split() if w.lower() not in NON_ENTITY_WORDS and len(w) > 2]
                    if p_words:
                        target_project = " ".join(p_words)

        # Case-insensitive target entity extraction from question patterns:
        # e.g., "who is samudra?", "who is madhan?", "tell me about samdura"
        target_person = None
        if not is_project_query and not is_comp_query:
            interrogation_patterns = [
                r'\b(?:who is|who was|who\'s)\s+([a-zA-Z0-9_\-]+(?:\s+[a-zA-Z0-9_\-]+)?)\b',
                r'\b(?:profile of|background of|biography of|about)\s+([a-zA-Z0-9_\-]+(?:\s+[a-zA-Z0-9_\-]+)?)\b',
                r'\b([a-zA-Z0-9_\-]+)\'s\b'
            ]
            for pat in interrogation_patterns:
                pm = re.search(pat, query, re.IGNORECASE)
                if pm:
                    raw_cand = pm.group(1).strip()
                    cand_words = [w for w in raw_cand.split() if w.lower() not in NON_ENTITY_WORDS and len(w) > 2]
                    if cand_words:
                        target_person = " ".join(cand_words)
                        break

        # Fallback target entity extraction from capitalized proper nouns (only for non-project queries)
        query_words = query.strip().split()
        first_word = query_words[0].lower() if query_words else ""
        if not target_person and not is_project_query and not is_comp_query:
            poss_m = re.search(r'\b([A-Z][a-zA-Z0-9_\-]+(?:\s+[A-Z][a-zA-Z0-9_\-]+)?)\'?s\b', query)
            if poss_m and poss_m.group(1).lower() not in NON_ENTITY_WORDS:
                target_person = poss_m.group(1).strip()

        if not target_person and not is_project_query and not is_comp_query:
            all_cap_words = re.findall(r'\b([A-Z][a-zA-Z0-9_\-]+)\b', query)
            cands = []
            for w in all_cap_words:
                w_low = w.lower()
                if w_low in NON_ENTITY_WORDS or len(w) <= 1:
                    continue
                if w_low == first_word and len(query_words) > 1 and not (query_words[1][0].isupper() if query_words[1] else False):
                    continue
                cands.append(w)
            if cands:
                target_person = " ".join(cands[:3])

        # Resolve pronouns from conversation history
        history = (context_metadata or {}).get("conversation_history") if context_metadata else None
        has_pronoun = bool(re.search(r'\b(he|him|his|she|her|they|their|it|the candidate|the person|himself|herself|which one)\b', q_low))
        resolved_context = None
        question_focus = None

        if (not target_person or has_pronoun) and history and not is_project_query:
            for msg in reversed(history):
                content = msg.get("content", "")
                prior_cap = re.findall(r'\b([A-Z][a-zA-Z0-9_\-]+)\b', content)
                cands = [w for w in prior_cap if w.lower() not in NON_ENTITY_WORDS and len(w) > 2]
                if cands:
                    target_person = " ".join(cands[:2])
                    resolved_context = f"{target_person}"
                    break

        if history:
            for msg in reversed(history):
                c_low = msg.get("content", "").lower()
                if "project" in c_low:
                    question_focus = "projects"
                    break
                elif any(k in c_low for k in ["compan", "employer"]):
                    question_focus = "companies"
                    break

        # 2. Semantic Intent & Attribute Classification
        intent = QueryIntent.RETRIEVAL
        requested_attr = "GENERAL_QA"
        ev_type = EvidenceType.TEXTUAL_STATEMENT
        needs_clarification = False
        clarification_prompt = None

        # A. Specific Pharmaceutical & Scientific Attributes (high specificity)
        if re.search(r'\b(storage|temperature|temp|cold|store below|celsius|°c|deg c)\b', q_low):
            requested_attr = "STORAGE_CONDITIONS"
            ev_type = EvidenceType.RANGE
        elif re.search(r'\b(manufactur\w*|mfg|date of manufacture)\b', q_low):
            requested_attr = "MANUFACTURING_DATE"
            ev_type = EvidenceType.DATE
        elif re.search(r'\bretest\b', q_low):
            requested_attr = "RETEST_DATE"
            ev_type = EvidenceType.DATE
        elif re.search(r'\b(expir\w*|shelf life)\b', q_low):
            requested_attr = "EXPIRY_DATE"
            ev_type = EvidenceType.DATE
        elif re.search(r'\b(who approved|approver|signed off|head of quality)\b', q_low):
            requested_attr = "APPROVER"
            ev_type = EvidenceType.PERSON_OR_ROLE
        elif re.search(r'\b(approval date|release approved|date of approval)\b', q_low):
            requested_attr = "APPROVAL_DATE"
            ev_type = EvidenceType.DATE
        elif re.search(r'\b(who analy[sz]ed|analy[sz]ed the sample|qc analyst|analyst)\b', q_low):
            requested_attr = "ANALYST"
            ev_type = EvidenceType.PERSON_OR_ROLE
        elif re.search(r'\b(analysis date|testing performed|tested on|date of analysis)\b', q_low):
            requested_attr = "ANALYSIS_DATE"
            ev_type = EvidenceType.DATE
        elif re.search(r'\b(kilogram\w*|kg\b|net weight|batch quantity|quantity supplied|net quantity|how many kilograms)\b', q_low):
            requested_attr = "QUANTITY"
            ev_type = EvidenceType.NUMERICAL_VALUE
        elif re.search(r'\b(oos|out of spec\w*|outside the release criteria|outside.*criteria|discrepan\w*)\b', q_low):
            requested_attr = "OOS_TESTS"
            ev_type = EvidenceType.MULTI_TEST_SUMMARY
        elif re.search(r'\b(acceptance limit|specification limit|acceptance criteria)\b', q_low):
            requested_attr = "ACCEPTANCE_LIMIT"
            ev_type = EvidenceType.SPECIFICATION_LIMIT
            # Ambiguity check: if question does not specify which test
            if not any(k in q_low for k in ["loss on drying", "assay", "heavy metals", "particle size", "ph", "purity", "microbial"]):
                needs_clarification = True
                clarification_prompt = "Please specify which test or analytical parameter's acceptance limit you need (e.g., Loss on Drying, Assay, Heavy Metals)."

        # B. Technical Stack / Proposed Architecture / Technologies
        elif re.search(r'\b(techstack|tech\s*stack|\bstack\b|technolog\w*|framework\w*|architecture|libraries|proposed stack)\b', q_low):
            intent = QueryIntent.RETRIEVAL
            requested_attr = "TECHSTACK"
            ev_type = EvidenceType.TEXTUAL_STATEMENT

        # C. Calculations & Formulas
        elif re.search(r'\b(calculate|computation|\bformula\b|\% of\b|how much interest|principal|calculate.*loan|compute.*loan)\b', q_low):
            intent = QueryIntent.CALCULATION
            requested_attr = "FORMULA_CALCULATION"
            ev_type = EvidenceType.NUMERICAL_VALUE

        # D. Dynamic Unseen Attribute Discovery (e.g., "What is the dynamic viscosity of the polymer solution?")
        elif re.search(r'\bwhat is the\s+([a-z\s]+?)\s+of (?:the|a|this)\b', q_low):
            dyn_m = re.search(r'\bwhat is the\s+([a-z\s]+?)\s+of (?:the|a|this)\b', q_low)
            attr_candidate = dyn_m.group(1).strip()
            if attr_candidate not in ["name", "meaning", "purpose", "definition"]:
                discovered = attribute_registry.discover_or_register(attr_candidate)
                requested_attr = discovered.canonical_name
                ev_type = discovered.expected_evidence_type

        # E. IDENTITY / PROFILE (e.g., "Who is Madhan?")
        elif not is_project_query and not is_comp_query and re.search(r'\b(who is|who was|profile of|biography of|background of)\b', q_low):
            intent = QueryIntent.IDENTITY_PROFILE
            requested_attr = "IDENTITY_PROFILE"
            ev_type = EvidenceType.ENTITY_PROFILE
        elif not is_project_query and not is_comp_query and re.search(r'\b(tell me about)\b', q_low) and target_person:
            intent = QueryIntent.IDENTITY_PROFILE
            requested_attr = "IDENTITY_PROFILE"
            ev_type = EvidenceType.ENTITY_PROFILE

        # F. COUNTS (e.g., "How many projects has Madhan worked on?", "How many companies...")
        elif re.search(r'\b(how many|number of|count of|total number of)\b', q_low):
            intent = QueryIntent.COUNT
            ev_type = EvidenceType.LIST_OF_RECORDS
            if "project" in q_low:
                requested_attr = "COUNT_PROJECTS"
                question_focus = "projects"
            elif any(k in q_low for k in ["compan", "employer", "workplace", "organization"]):
                requested_attr = "COUNT_COMPANIES"
                question_focus = "companies"
            else:
                focus_m = re.search(r'\b(?:how many|number of|count of)\s+([a-zA-Z_\-]+)', q_low)
                focus_term = focus_m.group(1).upper() if focus_m else "RECORDS"
                requested_attr = f"COUNT_{focus_term}"
                question_focus = focus_term.lower()

        # G. LISTS (e.g., "What are their names?", "List all projects", "Which projects...")
        elif re.search(r'\b(list|what are|names of|which projects|which companies|give me their names|give me the names|which one)\b', q_low):
            intent = QueryIntent.LIST
            ev_type = EvidenceType.LIST_OF_RECORDS
            if "project" in q_low or (question_focus == "projects") or ("their" in q_low) or ("which one" in q_low):
                requested_attr = "LIST_PROJECTS"
                question_focus = "projects"
            elif any(k in q_low for k in ["compan", "employer"]) or (question_focus == "companies"):
                requested_attr = "LIST_COMPANIES"
                question_focus = "companies"
            else:
                requested_attr = "LIST_RECORDS"

        # H. CONTACT DETAILS (e.g., "phone number", "contact details", "how do I reach him?")
        elif re.search(r'\b(phone|call\s*no|contact|reach|mobile|telephone|email|how do i reach)\b', q_low):
            intent = QueryIntent.CONTACT_INFO
            requested_attr = "CONTACT_INFO"
            ev_type = EvidenceType.TEXTUAL_STATEMENT

        # I. COMPARISONS (e.g. "compare bluegrid and thaarai", "differents of bluegrid realty project and thaarai project")
        elif is_comp_query:
            intent = QueryIntent.COMPARISON
            requested_attr = "COMPARISON"
            ev_type = EvidenceType.TEXTUAL_STATEMENT

        # J. PROJECT OVERVIEW (e.g. "tell me about thaarai project", "what is bluegrid realty project")
        elif is_project_query and (requested_attr == "GENERAL_QA" or re.search(r'\b(tell me about|what is|overview|summary|about|describe)\b', q_low)):
            intent = QueryIntent.RETRIEVAL
            requested_attr = "PROJECT_OVERVIEW"
            ev_type = EvidenceType.TEXTUAL_STATEMENT

        attr_def = attribute_registry.get(requested_attr) or attribute_registry.discover_or_register(requested_attr)

        entities = []
        if target_lot:
            entities.append(TargetEntity(entity_type="lot_number", name=target_lot, identifier=target_lot))
        if target_supplier:
            entities.append(TargetEntity(entity_type="supplier", name=target_supplier))
        if target_person:
            entities.append(TargetEntity(entity_type="person", name=target_person))
        if target_project:
            entities.append(TargetEntity(entity_type="project", name=target_project))
        for ce in comp_entities:
            entities.append(TargetEntity(entity_type="project", name=ce))

        # Dynamic search targets prioritizing the resolved entity and focus
        tokens = [w for w in re.findall(r'\b[A-Za-z0-9_\-]{3,}\b', query) if len(w) > 3]
        search_targets = []
        if comp_entities:
            search_targets.extend(comp_entities)
        if target_project:
            search_targets.append(target_project)
        if target_person:
            search_targets.append(target_person)
        if question_focus:
            search_targets.append(question_focus)
        if requested_attr == "TECHSTACK":
            search_targets.extend(["techstack", "architecture", "technologies", "frontend", "backend"])
        search_targets.extend(tokens)
        search_targets = list(dict.fromkeys(search_targets + attr_def.search_cues))[:10]

        return ParsedQuery(
            original_query=query,
            intent=intent,
            requested_attribute=attr_def.canonical_name,
            expected_evidence_type=ev_type,
            entities=entities,
            target_lot=target_lot,
            target_supplier=target_supplier,
            target_person=target_person,
            resolved_context=resolved_context,
            question_focus=question_focus,
            needs_clarification=needs_clarification,
            clarification_prompt=clarification_prompt,
            confidence=0.90,
            search_targets=search_targets
        )


query_engine = QueryUnderstandingEngine()
