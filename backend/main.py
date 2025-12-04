import os
import time
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from openai import OpenAI
from supabase import create_client, Client
from posthog import Posthog 
from dotenv import load_dotenv

load_dotenv()

# 1. Setup Clients
openai_client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
supabase: Client = create_client(os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_KEY"))
posthog = Posthog(project_api_key=os.getenv("POSTHOG_API_KEY"), host=os.getenv("POSTHOG_HOST"))

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# NEW: Added 'language' field with a default value
class ImagePayload(BaseModel):
    image: str
    user_id: str
    language: str = "No Translation" 

# Admin Routes (Keep these for your demo/testing)
@app.get("/admin/upgrade")
async def upgrade_user(user_id: str):
    supabase.table("users").update({"is_premium": True}).eq("id", user_id).execute()
    return {"message": f"User {user_id} upgraded."}

@app.get("/admin/reset")
async def reset_user(user_id: str):
    supabase.table("users").update({"snaps_count": 0, "is_premium": False}).eq("id", user_id).execute()
    return {"message": f"User {user_id} reset."}

@app.post("/analyze")
async def analyze_image(payload: ImagePayload):
    start_time = time.time()
    
    try:
        # Check User
        user_data = supabase.table("users").select("*").eq("id", payload.user_id).execute()
        
        if not user_data.data:
            supabase.table("users").insert({"id": payload.user_id}).execute()
            current_snaps = 0
            is_premium = False
        else:
            user = user_data.data[0]
            current_snaps = user["snaps_count"]
            is_premium = user["is_premium"]

        FREE_LIMIT = 3
        if not is_premium and current_snaps >= FREE_LIMIT:
            # Track Paywall Hit
            posthog.capture(
                distinct_id=payload.user_id, 
                event="paywall_hit", 
                properties={"snaps_count": current_snaps}
            )
            posthog.flush() 
            raise HTTPException(status_code=402, detail="Limit reached")

        # ---------------------------------------------------------
        # NEW: DYNAMIC PROMPT LOGIC (Translation)
        # ---------------------------------------------------------
        if payload.language == "No Translation":
            prompt_text = "Extract text/code from this image exactly as is. Return ONLY content."
        else:
            prompt_text = f"Extract the text from this image and then TRANSLATE it into {payload.language}. Return ONLY the translated content."

        # Run AI
        response = openai_client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "user", "content": [
                    {"type": "text", "text": prompt_text},
                    {"type": "image_url", "image_url": {"url": payload.image}}
                ]}
            ],
            max_tokens=800 # Increased slightly to allow for longer translations
        )
        extracted_text = response.choices[0].message.content

        # Update DB
        supabase.table("users").update({"snaps_count": current_snaps + 1}).eq("id", payload.user_id).execute()

        # Track Success
        latency = (time.time() - start_time) * 1000
        print(f"Tracking success for: {payload.user_id} (Lang: {payload.language})")
        
        posthog.capture(
            distinct_id=payload.user_id, 
            event="snap_generated", 
            properties={
                "latency_ms": latency,
                "is_premium": is_premium,
                "language": payload.language, # Track which languages are popular!
                "success": True
            }
        )
        posthog.flush() 

        return {"text": extracted_text, "snaps_left": FREE_LIMIT - (current_snaps + 1), "is_premium": is_premium}
    
    except Exception as e:
        # Track Error
        latency = (time.time() - start_time) * 1000
        print(f"Tracking error: {e}")
        
        posthog.capture(
            distinct_id=payload.user_id, 
            event="snap_failed", 
            properties={
                "error": str(e),
                "latency_ms": latency
            }
        )
        posthog.flush() 
        
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)