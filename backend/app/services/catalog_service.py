"""Engineering catalog service backed by the full 88-component catalog + SQLite overrides."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List, Optional
from pydantic import BaseModel

from app.services import db_service

CATALOG_JSON = Path(__file__).resolve().parent.parent / "data" / "catalog.json"


class CatalogProduct(BaseModel):
    id: str
    name: str
    part_number: str
    category: str
    subcategory: str
    description: str
    specifications: dict
    price_inr: Optional[float] = None
    price_usd: Optional[float] = None
    currency: str = "INR"
    availability: str = "in_stock"
    stock_qty: Optional[int] = None
    image_url: str = ""
    datasheet_url: Optional[str] = None
    buy_urls: dict = {}
    alternatives: List[str] = []
    tags: List[str] = []
    manufacturer: str = ""
    rating: Optional[float] = None
    reviews: Optional[int] = None


def _load_base_catalog() -> List[CatalogProduct]:
    if not CATALOG_JSON.exists():
        return []
    raw = json.loads(CATALOG_JSON.read_text(encoding="utf-8"))
    return [CatalogProduct(**item) for item in raw]


_BASE_PRODUCTS: List[CatalogProduct] = _load_base_catalog()


def get_all_catalog() -> List[CatalogProduct]:
    overrides = db_service.get_catalog_overrides()
    if not overrides:
        return list(_BASE_PRODUCTS)
    merged: List[CatalogProduct] = []
    for p in _BASE_PRODUCTS:
        if p.id in overrides:
            data = p.model_dump()
            data.update(overrides[p.id])
            merged.append(CatalogProduct(**data))
        else:
            merged.append(p)
    return merged


# Kept for backwards compatibility with any direct imports
CATALOG: Dict[str, CatalogProduct] = {p.name.lower(): p for p in _BASE_PRODUCTS}


def search_catalog(query: str) -> List[CatalogProduct]:
    q = query.strip().lower()
    products = get_all_catalog()
    if not q:
        return products
    tokens = [t for t in q.replace("-", " ").split() if len(t) > 1]
    scored = []
    for product in products:
        haystack = " ".join([
            product.name.lower(),
            product.part_number.lower(),
            product.category.lower(),
            product.subcategory.lower(),
            product.description.lower(),
            product.manufacturer.lower(),
            " ".join(t.lower() for t in product.tags),
        ])
        score = 0
        if q in product.name.lower():
            score += 10
        if q in haystack:
            score += 5
        for tok in tokens:
            if tok in product.name.lower():
                score += 4
            elif tok in haystack:
                score += 2
        if score > 0:
            scored.append((score, product))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [p for _, p in scored]


def get_by_id(product_id: str) -> Optional[CatalogProduct]:
    for p in get_all_catalog():
        if p.id == product_id:
            return p
    return None


def find_best_match(component_name: str, search_query: str = "") -> Optional[CatalogProduct]:
    """Find the best matching catalog product for a component name or query."""
    text = f"{component_name} {search_query}".lower().replace("-", " ")
    tokens = [t for t in text.split() if len(t) >= 2]
    best: Optional[CatalogProduct] = None
    best_score = 0

    for product in get_all_catalog():
        pname = product.name.lower().replace("-", " ")
        score = 0
        if pname == component_name.lower().strip():
            score += 50
        if pname in text or component_name.lower().strip() in pname:
            score += 25
        for tag in product.tags:
            t_clean = tag.lower().replace("-", " ")
            if t_clean in text:
                score += 6
        for tok in tokens:
            if tok in pname:
                score += 4
        if score > best_score:
            best_score = score
            best = product

    return best if best_score >= 6 else None


def get_catalog_for_components(component_names: List[str]) -> List[CatalogProduct]:
    results: List[CatalogProduct] = []
    seen_ids = set()
    for name in component_names:
        match = find_best_match(name)
        if match and match.id not in seen_ids:
            seen_ids.add(match.id)
            results.append(match)
    return results
