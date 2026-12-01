from threading import RLock
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, StringConstraints

app = FastAPI(title="Fashion Loft API")

stock_lock = RLock()
orders = {}
PRODUCTS = [
    {"id": 1, "name": "Relaxed Linen Shirt", "gender": "Men", "category": "Casual", "price": 2490, "stock": 12, "description": "A breathable linen shirt with a relaxed fit."},
    {"id": 2, "name": "Tailored Blazer", "gender": "Women", "category": "Formal", "price": 5490, "stock": 8, "description": "A structured blazer with a single-button closure."},
    {"id": 3, "name": "Straight-Leg Trousers", "gender": "Men", "category": "Formal", "price": 3290, "stock": 10, "description": "Straight-cut trousers with a tailored finish."},
    {"id": 4, "name": "Cotton Day Dress", "gender": "Women", "category": "Casual", "price": 2890, "stock": 6, "description": "A lightweight cotton dress for everyday wear."},
    {"id": 5, "name": "Olive Field Jacket", "gender": "Men", "category": "Outerwear", "price": 6290, "stock": 9, "description": "A lightweight utility jacket with roomy front pockets."},
    {"id": 6, "name": "Ribbed Cardigan", "gender": "Women", "category": "Knitwear", "price": 3690, "stock": 11, "description": "A soft ivory cardigan with a relaxed fit and ribbed cuffs."},
    {"id": 7, "name": "Canvas Market Tote", "gender": "Unisex", "category": "Accessories", "price": 1490, "stock": 14, "description": "A sturdy canvas tote with an interior pocket."},
    {"id": 8, "name": "Leather Ballet Flats", "gender": "Women", "category": "Footwear", "price": 4890, "stock": 7, "description": "Soft brown leather flats with a rounded toe."},
    {"id": 9, "name": "Suede Desert Boots", "gender": "Men", "category": "Footwear", "price": 5790, "stock": 8, "description": "Sand suede ankle boots with a cushioned sole and lace-up fastening."},
    {"id": 10, "name": "Textured Crewneck Sweater", "gender": "Men", "category": "Knitwear", "price": 3890, "stock": 10, "description": "A charcoal knit with a textured finish and ribbed cuffs."},
    {"id": 11, "name": "Leather Everyday Belt", "gender": "Men", "category": "Accessories", "price": 1690, "stock": 14, "description": "A dark brown leather belt with a brushed metal buckle."},
    {"id": 12, "name": "Belted Trench Coat", "gender": "Women", "category": "Outerwear", "price": 7490, "stock": 7, "description": "A camel trench with a removable waist belt and relaxed shoulders."},
    {"id": 13, "name": "Leather Crossbody Bag", "gender": "Women", "category": "Accessories", "price": 3290, "stock": 9, "description": "A compact chocolate leather bag with an adjustable strap."},
]


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/products")
def list_products(
    gender: Literal["Men", "Women", "Unisex"] | None = None,
    category: Literal["Casual", "Formal", "Outerwear", "Knitwear", "Accessories", "Footwear"] | None = None,
):
    with stock_lock:
        return [
            product.copy()
            for product in PRODUCTS
            if (gender is None or product["gender"] == gender)
            and (category is None or product["category"] == category)
        ]

@app.get("/api/products/{product_id}")
def product_detail(product_id: int):
    for product in PRODUCTS:
        if product["id"] == product_id:
            return product
    raise HTTPException(status_code=404, detail="Product not found")



class CartItem(BaseModel):
    product_id: int
    quantity: int = Field(gt=0)


class CartQuote(BaseModel):
    items: list[CartItem] = Field(min_length=1, max_length=len(PRODUCTS))



DeliveryText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=180)]


class Checkout(CartQuote):
    request_id: UUID
    name: DeliveryText
    phone: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\+?[0-9][0-9 ()-]{6,19}$")]
    address: DeliveryText
    city: DeliveryText
    payment: Literal["demo_cod"]


def validated_lines(cart: CartQuote):
    quantities = {}
    for item in cart.items:
        quantities[item.product_id] = quantities.get(item.product_id, 0) + item.quantity

    lines = []
    for product_id, quantity in quantities.items():
        product = product_detail(product_id)
        if quantity > product["stock"]:
            raise HTTPException(status_code=409, detail=f"Insufficient stock for {product['name']}")
        lines.append((product, quantity))
    return lines


@app.post("/api/cart/quote")
def quote_cart(cart: CartQuote):
    with stock_lock:
        subtotal = sum(product["price"] * quantity for product, quantity in validated_lines(cart))
        return {"currency": "NPR", "subtotal": subtotal}


@app.post("/api/orders", status_code=201)
def place_order(checkout: Checkout):
    with stock_lock:
        if checkout.request_id in orders:
            return orders[checkout.request_id]

        lines = validated_lines(checkout)
        receipt = {
            "reference": "FL-" + uuid4().hex[:12].upper(),
            "currency": "NPR",
            "total": sum(product["price"] * quantity for product, quantity in lines),
            "items": [
                {"name": product["name"], "quantity": quantity, "price": product["price"]}
                for product, quantity in lines
            ],
            "payment": checkout.payment,
        }
        for product, quantity in lines:
            product["stock"] -= quantity
        orders[checkout.request_id] = receipt
        return receipt

