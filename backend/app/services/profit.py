from app.schemas import ProfitEstimateRequest, ProfitEstimateResponse


def estimate_profit(request: ProfitEstimateRequest) -> ProfitEstimateResponse:
    cost_per_acre = sum(request.costs_per_acre.model_dump().values())
    total_cost = cost_per_acre * request.area_acres
    total_yield = request.yield_qtl_per_acre * request.area_acres
    revenue = total_yield * request.selling_price_inr_per_qtl
    profit = revenue - total_cost

    return ProfitEstimateResponse(
        crop_name=request.crop_name,
        area_acres=request.area_acres,
        total_cost_per_acre_inr=round(cost_per_acre, 2),
        total_cost_inr=round(total_cost, 2),
        total_yield_qtl=round(total_yield, 2),
        estimated_revenue_inr=round(revenue, 2),
        estimated_profit_inr=round(profit, 2),
        return_on_cost_percent=round((profit / total_cost) * 100, 2) if total_cost else None,
        break_even_price_inr_per_qtl=round(total_cost / total_yield, 2) if total_yield else None,
        assumptions=[
            "Total cost = sum of the supplied per-acre cost categories × area in acres.",
            "Revenue = supplied yield (quintals/acre) × area × supplied selling price (INR/quintal).",
            "Estimated profit = revenue − total cost; return on cost = profit ÷ total cost × 100.",
            "Break-even price = total cost ÷ total yield. It is null when total yield is zero.",
            "All prices, yields and costs must be supplied by the caller; no market feed or default market data is used.",
        ],
    )
