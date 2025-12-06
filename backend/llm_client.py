import os
import json
from openai import OpenAI

# Configuration for Local LLM
LLM_API_BASE = "http://127.0.0.1:5000/v1"
LLM_API_KEY = "local"

# Configuration for Gemini
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/openai/"

local_client = OpenAI(base_url=LLM_API_BASE, api_key=LLM_API_KEY)

# Gemini client (uses OpenAI-compatible endpoint)
gemini_client = None
if GEMINI_API_KEY:
    gemini_client = OpenAI(base_url=GEMINI_API_BASE, api_key=GEMINI_API_KEY)

def generate_adventure_text(system_prompt: str, user_prompt: str) -> str:
    """Generic generation function using local LLM"""
    try:
        response = local_client.chat.completions.create(
            model="local-model", 
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=0.7,
            max_tokens=500
        )
        return response.choices[0].message.content
    except Exception as e:
        print(f"LLM Error: {e}")
        return f"Erro: {str(e)}"

def generate_dm_narration(system_prompt: str, context_json: str) -> str:
    """Specialized for DM narration with JSON context - Local LLM"""
    user_msg = f"CONTEXTO ATUAL (JSON):\n{context_json}\n\nNarre o que acontece a seguir:"
    return generate_adventure_text(system_prompt, user_msg)

def generate_dm_narration_gemini(system_prompt: str, context_json: str) -> str:
    """DM narration using Gemini API"""
    if not gemini_client:
        return "Erro: GEMINI_API_KEY não configurada."
    
    user_msg = f"CONTEXTO ATUAL (JSON):\n{context_json}\n\nNarre o que acontece a seguir de forma breve e empolgante:"
    try:
        response = gemini_client.chat.completions.create(
            model="gemini-2.5-flash-lite",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_msg}
            ],
            temperature=0.8,
            max_tokens=500
        )
        return response.choices[0].message.content
    except Exception as e:
        print(f"Gemini DM Error: {e}")
        return f"Erro Gemini: {str(e)}"

def parse_adventure_from_text(adventure_text: str) -> dict:
    """Uses LLM to parse unstructured text into Adventure JSON format"""
    system_prompt = """
    You are an AI that converts RPG adventure notes into strict JSON format.
    Output ONLY valid JSON. No markdown, no explanations.
    
    Structure:
    {
      "id": "slug-id",
      "title": "Adventure Title",
      "summary": "Short summary",
      "scenes": [
        {
            "id": "scene-1", "title": "...", "description": "...", 
            "enemies": [{"name": "...", "hp": 1, "maxHp": 1}]
        }
      ]
    }
    
    For scenes with choices (like Scene 2A and 2B), create separate scene objects in the list.
    """
    
    try:
        response = local_client.chat.completions.create(
            model="local-model",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": adventure_text}
            ],
            temperature=0.1,
            max_tokens=2000
        )
        content = response.choices[0].message.content
        if "```json" in content:
            content = content.split("```json")[1].split("```")[0]
        elif "```" in content:
            content = content.split("```")[1]
            
        return json.loads(content)
    except Exception as e:
        print(f"Adventure Parse Error: {e}")
        return {"error": str(e), "raw": content if 'content' in locals() else ""}

def generate_adventure_with_gemini(description: str) -> dict:
    """Uses Gemini API to generate a complete adventure from a brief description"""
    if not gemini_client:
        return {"error": "GEMINI_API_KEY not configured. Set it as an environment variable."}
    
    system_prompt = """Você é um criador de aventuras de RPG para crianças. 
Crie uma aventura completa baseada na descrição do usuário.
Responda APENAS com JSON válido, sem markdown.

Estrutura obrigatória:
{
  "title": "Título da Aventura",
  "summary": "Resumo breve da aventura",
  "scenes": [
    {
      "id": "scene-1",
      "title": "Nome da Cena",
      "description": "Descrição detalhada do que acontece nesta cena",
      "enemies": [{"name": "Nome do Inimigo", "hp": 5, "maxHp": 5}]
    }
  ]
}

Regras:
- Crie entre 3 a 5 cenas
- Cada cena deve ter pelo menos 1 inimigo (exceto cenas de diálogo/exploração)
- HP dos inimigos: minions = 3-5, chefes = 8-12
- Seja criativo e divertido!
- Adapte para ser apropriado para crianças (6-12 anos)
"""

    try:
        response = gemini_client.chat.completions.create(
            model="gemini-2.5-flash-lite",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Crie uma aventura sobre: {description}"}
            ],
            temperature=0.8,
            max_tokens=4000
        )
        content = response.choices[0].message.content
        
        # Clean up markdown if present
        if "```json" in content:
            content = content.split("```json")[1].split("```")[0]
        elif "```" in content:
            content = content.split("```")[1]
        
        return json.loads(content.strip())
    except json.JSONDecodeError as e:
        print(f"Gemini JSON Parse Error: {e}")
        return {"error": f"Erro ao parsear JSON: {str(e)}", "raw": content if 'content' in locals() else ""}
    except Exception as e:
        print(f"Gemini API Error: {e}")
        return {"error": str(e)}

