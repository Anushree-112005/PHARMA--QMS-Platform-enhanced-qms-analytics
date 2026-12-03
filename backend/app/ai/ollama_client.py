import json
import logging
from typing import Dict, Any, Optional, List
import httpx
from backend.app.ai.config import ai_settings
from backend.app.ai.schemas.common import AIHealthResponse

logger = logging.getLogger("pharma_ai.ollama_client")

class OllamaClient:
    """
    Dedicated asynchronous HTTP client for local Ollama engine.
    Optimized for low-RAM Windows 11 execution on E:\\Ollama.
    """
    def __init__(self, base_url: Optional[str] = None):
        self.base_url = (base_url or ai_settings.OLLAMA_BASE_URL).rstrip("/")
        self.model = ai_settings.OLLAMA_MODEL
        self.embedding_model = ai_settings.OLLAMA_EMBEDDING_MODEL
        self.timeout = ai_settings.AI_INFERENCE_TIMEOUT_SECONDS

    async def get_health(self, active_requests: int = 0) -> AIHealthResponse:
        """
        Queries local Ollama tags endpoint to determine engine reachability
        and verify installation of required language and embedding models.
        """
        url = f"{self.base_url}/api/tags"
        try:
            async with httpx.AsyncClient(timeout=4.0) as client:
                res = await client.get(url)
                if res.status_code == 200:
                    data = res.json()
                    models = [m.get("name", "") for m in data.get("models", [])]
                    
                    # Normalize model tags (e.g., 'qwen2.5:1.5b' vs 'qwen2.5:1.5b:latest')
                    model_found = any(self.model in m for m in models)
                    embed_found = any(self.embedding_model in m for m in models)
                    
                    status_str = "online" if (model_found and embed_found) else ("degraded" if model_found else "offline")
                    details = None
                    if not model_found:
                        details = f"Configured model '{self.model}' is not present in local storage."
                    elif not embed_found:
                        details = f"Embedding model '{self.embedding_model}' is not loaded."
                    else:
                        details = "All local models verified and ready for analytical inference."

                    return AIHealthResponse(
                        status=status_str,
                        ollama_available=True,
                        configured_model=self.model,
                        model_available=model_found,
                        configured_embedding_model=self.embedding_model,
                        embedding_model_available=embed_found,
                        concurrency_limit=ai_settings.AI_MAX_CONCURRENT_REQUESTS,
                        active_requests=active_requests,
                        details=details
                    )
                else:
                    return AIHealthResponse(
                        status="offline",
                        ollama_available=False,
                        configured_model=self.model,
                        model_available=False,
                        configured_embedding_model=self.embedding_model,
                        embedding_model_available=False,
                        active_requests=active_requests,
                        details=f"Ollama returned HTTP {res.status_code}"
                    )
        except httpx.ConnectError:
            logger.warning("Unable to connect to local Ollama server at %s", self.base_url)
            return AIHealthResponse(
                status="offline",
                ollama_available=False,
                configured_model=self.model,
                model_available=False,
                configured_embedding_model=self.embedding_model,
                embedding_model_available=False,
                active_requests=active_requests,
                details="Local Ollama server is offline. Please launch Ollama via start_ollama.bat."
            )
        except Exception as e:
            logger.error("Health check unexpected error: %s", str(e))
            return AIHealthResponse(
                status="offline",
                ollama_available=False,
                configured_model=self.model,
                model_available=False,
                configured_embedding_model=self.embedding_model,
                embedding_model_available=False,
                active_requests=active_requests,
                details=f"Ollama connection check failed: {type(e).__name__}"
            )

    async def generate_chat_json(
        self,
        system_prompt: str,
        user_prompt: str,
        model: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
        timeout: Optional[float] = None
    ) -> Dict[str, Any]:
        """
        Executes non-streaming structured chat completion requesting JSON format.
        """
        target_model = model or self.model
        temp = temperature if temperature is not None else ai_settings.AI_TEMPERATURE
        tokens = max_tokens or ai_settings.AI_MAX_OUTPUT_TOKENS
        req_timeout = timeout or self.timeout

        payload = {
            "model": target_model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            "format": "json",
            "stream": False,
            "options": {
                "temperature": temp,
                "num_predict": tokens,
                "num_ctx": ai_settings.AI_MAX_CONTEXT_TOKENS
            },
            "keep_alive": ai_settings.AI_KEEP_ALIVE
        }

        url = f"{self.base_url}/api/chat"
        async with httpx.AsyncClient(timeout=req_timeout) as client:
            try:
                response = await client.post(url, json=payload)
                response.raise_for_status()
                data = response.json()
                content = data.get("message", {}).get("content", "{}")
                return self._parse_json_robustly(content)
            except httpx.TimeoutException:
                logger.error("Ollama inference timed out after %s seconds", req_timeout)
                raise TimeoutError(f"Inference request exceeded timeout of {req_timeout}s.")
            except httpx.ConnectError:
                logger.error("Failed to connect to Ollama at %s during generation", self.base_url)
                raise ConnectionError("Local Ollama server is unreachable.")
            except (json.JSONDecodeError, ValueError) as jde:
                logger.error("Ollama output could not be parsed as JSON: %s", str(jde))
                raise ValueError("Model output did not adhere to valid JSON.")

    @staticmethod
    def _parse_json_robustly(content: str) -> Dict[str, Any]:
        """
        Parses JSON content returned by LLM, handling markdown backticks,
        partial completions, and minor syntax anomalies.
        """
        raw = content.strip()
        if raw.startswith("```json"):
            raw = raw[7:]
        elif raw.startswith("```"):
            raw = raw[3:]
        if raw.endswith("```"):
            raw = raw[:-3]
        raw = raw.strip()

        # 1. Standard parse
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            pass

        # 2. Extract substring from first '{' to last '}'
        first_brace = raw.find("{")
        last_brace = raw.rfind("}")
        if first_brace != -1 and last_brace > first_brace:
            candidate = raw[first_brace:last_brace + 1]
            try:
                return json.loads(candidate)
            except json.JSONDecodeError:
                pass

        # 3. Truncated repair: If text was cut off, close open strings and brackets/braces
        if first_brace != -1:
            candidate = raw[first_brace:]
            in_str = False
            esc = False
            open_chars = []
            for ch in candidate:
                if ch == '\\' and not esc:
                    esc = True
                    continue
                if ch == '"' and not esc:
                    in_str = not in_str
                elif not in_str:
                    if ch in ('{', '['):
                        open_chars.append(ch)
                    elif ch == '}' and open_chars and open_chars[-1] == '{':
                        open_chars.pop()
                    elif ch == ']' and open_chars and open_chars[-1] == '[':
                        open_chars.pop()
                esc = False

            repair = candidate
            if in_str:
                repair += '"'
            for ch in reversed(open_chars):
                if ch == '{':
                    repair += '}'
                elif ch == '[':
                    repair += ']'

            try:
                return json.loads(repair)
            except json.JSONDecodeError:
                pass

        raise ValueError("Model output did not adhere to valid JSON.")

ollama_client = OllamaClient()

