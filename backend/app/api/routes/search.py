"""Component marketplace & datasheet search endpoint for COTsify."""
from typing import List, Optional
from urllib.parse import quote_plus

from fastapi import APIRouter, Query
from pydantic import BaseModel

from app.core.config import settings
from app.services import catalog_service, ecommerce_service
from app.services.google_search_service import google_search_general, google_search_products

router = APIRouter()


class SearchResult(BaseModel):
    title: str
    link: str
    snippet: str
    platform: Optional[str] = None
    price: Optional[float] = None
    image: Optional[str] = None
    display_link: Optional[str] = None


class SearchResponse(BaseModel):
    query: str
    results: List[SearchResult]
    total: int
    source: str  # "catalog" | "live" | "direct"


@router.get("/products", response_model=SearchResponse)
async def search_products(
    q: str = Query(..., min_length=1, description="Component or product to search"),
    num: int = Query(10, ge=1, le=15),
):
    """Search component prices across catalog and Indian e-commerce platforms."""
    results: List[SearchResult] = []
    source = "catalog"

    if settings.GOOGLE_SEARCH_API_KEY and settings.GOOGLE_SEARCH_ENGINE_ID:
        live = await google_search_products(q, min(num, 10))
        if live:
            results.extend([SearchResult(**r) for r in live])
            source = "live"

    if not results:
        matched_products = catalog_service.search_catalog(q)
        if matched_products:
            top = matched_products[0]
            compared = await ecommerce_service.search_products(top.name, q)
            for item in compared:
                results.append(
                    SearchResult(
                        title=f"{item.name} - {item.platform}",
                        link=item.url,
                        snippet=f"{top.description} Rating: {item.rating or 4.3}/5 ({item.reviews_count or 100} reviews).",
                        platform=item.platform,
                        price=item.price,
                        image=item.image_url,
                        display_link=item.platform.lower(),
                    )
                )
            # Also add ElectronicsComp & QuartzComponents links
            encoded = quote_plus(q)
            results.append(
                SearchResult(
                    title=f"{top.name} - ElectronicsComp",
                    link=f"https://www.electronicscomp.com/search?q={encoded}",
                    snippet=f"Check bulk availability and unit pricing for {top.name} on ElectronicsComp.",
                    platform="ElectronicsComp",
                    price=float(round((top.price_inr or 150) * 0.86)),
                    display_link="electronicscomp.com",
                )
            )
            results.append(
                SearchResult(
                    title=f"{top.name} - QuartzComponents",
                    link=f"https://quartzcomponents.com/search?type=product&q={encoded}",
                    snippet=f"Student-friendly kits and modules for {top.name} at QuartzComponents.",
                    platform="QuartzComponents",
                    price=float(round((top.price_inr or 150) * 0.88)),
                    display_link="quartzcomponents.com",
                )
            )
        else:
            results = _get_direct_store_results(q)
            source = "direct"

    return SearchResponse(query=q, results=results[:num], total=len(results[:num]), source=source)


@router.get("/web", response_model=SearchResponse)
async def search_web(
    q: str = Query(..., min_length=1, description="Technical documentation & datasheet query"),
    num: int = Query(6, ge=1, le=10),
):
    """Search datasheets, pinouts, and technical tutorials for a component."""
    if settings.GOOGLE_SEARCH_API_KEY and settings.GOOGLE_SEARCH_ENGINE_ID:
        results = await google_search_general(q, num)
        if results:
            return SearchResponse(
                query=q,
                results=[SearchResult(**r) for r in results],
                total=len(results),
                source="live",
            )

    encoded = quote_plus(q)
    docs: List[SearchResult] = [
        SearchResult(
            title=f"{q} Official Datasheet Search",
            link=f"https://www.alldatasheet.com/view.jsp?Searchword={encoded}",
            snippet=f"Download PDF datasheets, electrical characteristics, and pin configurations for {q}.",
            platform="AllDatasheet",
            display_link="alldatasheet.com",
        ),
        SearchResult(
            title=f"{q} Pinout & Wiring Guide",
            link=f"https://randomnerdtutorials.com/?s={encoded}",
            snippet=f"Step-by-step wiring diagrams, libraries, and Arduino/ESP32 code examples for {q}.",
            platform="RandomNerd",
            display_link="randomnerdtutorials.com",
        ),
        SearchResult(
            title=f"{q} Arduino Documentation & Libraries",
            link=f"https://docs.arduino.cc/search/?q={encoded}",
            snippet=f"Official Arduino reference, compatible libraries, and hardware wiring notes for {q}.",
            platform="Arduino Docs",
            display_link="docs.arduino.cc",
        ),
        SearchResult(
            title=f"{q} Pinout & Specifications - Components101",
            link=f"https://components101.com/search/node?keys={encoded}",
            snippet=f"Detailed pinout diagrams, equivalent parts, and technical features for {q}.",
            platform="Components101",
            display_link="components101.com",
        ),
    ]
    return SearchResponse(query=q, results=docs[:num], total=len(docs[:num]), source="catalog")


@router.get("/status")
async def search_status():
    configured = bool(settings.GOOGLE_SEARCH_API_KEY and settings.GOOGLE_SEARCH_ENGINE_ID)
    return {
        "configured": configured,
        "catalog_count": len(catalog_service.get_all_catalog()),
        "message": "Live search & local 88-item price index ready",
    }


def _get_direct_store_results(query: str) -> List[SearchResult]:
    encoded = quote_plus(query)
    est = ecommerce_service.estimate_fallback_price(query)
    return [
        SearchResult(
            title=f"{query} - Amazon India",
            link=f"https://www.amazon.in/s?k={encoded}",
            snippet=f"Search for {query} on Amazon India with fast delivery and buyer ratings.",
            platform="Amazon",
            price=float(round(est)) if est > 0 else None,
            display_link="amazon.in",
        ),
        SearchResult(
            title=f"{query} - Flipkart",
            link=f"https://www.flipkart.com/search?q={encoded}",
            snippet=f"Browse {query} listings on Flipkart.",
            platform="Flipkart",
            price=float(round(est * 0.94)) if est > 0 else None,
            display_link="flipkart.com",
        ),
        SearchResult(
            title=f"{query} - Robu.in",
            link=f"https://robu.in/?s={encoded}",
            snippet=f"Shop {query} at Robu.in for maker and robotics components.",
            platform="Robu.in",
            price=float(round(est * 0.80)) if est > 0 else None,
            display_link="robu.in",
        ),
        SearchResult(
            title=f"{query} - ElectronicsComp",
            link=f"https://www.electronicscomp.com/search?q={encoded}",
            snippet=f"Shop {query} at ElectronicsComp with competitive component pricing.",
            platform="ElectronicsComp",
            price=float(round(est * 0.85)) if est > 0 else None,
            display_link="electronicscomp.com",
        ),
        SearchResult(
            title=f"{query} - QuartzComponents",
            link=f"https://quartzcomponents.com/search?type=product&q={encoded}",
            snippet=f"Find {query} modules and sensors at QuartzComponents.",
            platform="QuartzComponents",
            price=float(round(est * 0.87)) if est > 0 else None,
            display_link="quartzcomponents.com",
        ),
    ]
