from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional

app = FastAPI(
    title="AgroVault AI Spoilage Predictor",
    description="Predicts crop shelf-life degradation, thermal spoilage risk, and dynamic FEFO markdown pricing.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

CROP_HEAT_SENSITIVITY = {
    "tomatoes": 1.35,
    "strawberries": 1.60,
    "spinach": 1.50,
    "mangoes": 1.25,
    "apples": 0.85,
    "potatoes": 0.65,
    "onions": 0.60,
}


class BatchRiskRequest(BaseModel):
    batch_id: str
    crop_name: str
    current_temp: float
    safe_limit: float
    days_to_expiry: int = Field(ge=0)
    price_per_kg: float = Field(gt=0)


class BatchRiskResponse(BaseModel):
    batch_id: str
    crop_name: str
    adjusted_shelf_life_days: float
    spoilage_risk_score: int
    risk_level: str
    recommended_discount_pct: int
    recommended_price_per_kg: float
    advisory: str


class BatchRiskListRequest(BaseModel):
    batches: List[BatchRiskRequest]


def evaluate_batch(req: BatchRiskRequest) -> BatchRiskResponse:
    sensitivity = CROP_HEAT_SENSITIVITY.get(req.crop_name.strip().lower(), 1.0)
    excess_heat = max(0.0, req.current_temp - req.safe_limit)

    # Thermal decay accelerates shelf-life loss proportionally to crop sensitivity
    shelf_life_loss = excess_heat * 0.75 * sensitivity
    adjusted_days = max(0.0, round(req.days_to_expiry - shelf_life_loss, 1))

    # Compute 0-100 risk score
    expiry_pressure = max(0.0, (7.0 - min(adjusted_days, 7.0)) / 7.0) * 55.0
    thermal_pressure = min(45.0, excess_heat * 14.0 * sensitivity)
    risk_score = int(min(100, round(expiry_pressure + thermal_pressure)))

    if excess_heat > 0 or adjusted_days <= 2.0 or risk_score >= 70:
        risk_level = "CRITICAL"
    elif adjusted_days <= 4.0 or risk_score >= 40:
        risk_level = "WARNING"
    else:
        risk_level = "SAFE"

    # Dynamic FEFO markdown pricing to prevent agricultural food waste
    if adjusted_days <= 1.0:
        discount_pct = 50
    elif adjusted_days <= 2.0:
        discount_pct = 35
    elif adjusted_days <= 4.0:
        discount_pct = 15
    else:
        discount_pct = 0

    recommended_price = round(req.price_per_kg * (1.0 - discount_pct / 100.0), 2)

    if excess_heat > 0:
        advisory = (
            f"Thermal breach (+{excess_heat:.1f}°C above limit): relocate immediately "
            f"and prioritize FEFO dispatch ({discount_pct}% markdown suggested)."
        )
    elif discount_pct > 0:
        advisory = (
            f"Approaching expiry ({adjusted_days:.1f}d effective life): apply {discount_pct}% "
            f"dynamic discount to clear stock before spoilage."
        )
    else:
        advisory = f"Optimal cold-chain conditions ({adjusted_days:.1f}d effective shelf life)."

    return BatchRiskResponse(
        batch_id=req.batch_id,
        crop_name=req.crop_name,
        adjusted_shelf_life_days=adjusted_days,
        spoilage_risk_score=risk_score,
        risk_level=risk_level,
        recommended_discount_pct=discount_pct,
        recommended_price_per_kg=recommended_price,
        advisory=advisory,
    )


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "AgroVault AI Spoilage Predictor"}


@app.post("/predict-risk", response_model=BatchRiskResponse)
def predict_risk(payload: BatchRiskRequest):
    return evaluate_batch(payload)


@app.post("/predict-batch-risks")
def predict_batch_risks(payload: BatchRiskListRequest):
    return {"predictions": [evaluate_batch(b) for b in payload.batches]}
