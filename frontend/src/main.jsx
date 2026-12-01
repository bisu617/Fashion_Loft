import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './store.css'

const price = new Intl.NumberFormat('en-NP', {
  style: 'currency',
  currency: 'NPR',
  maximumFractionDigits: 0,
})

const categories = ['Casual', 'Formal', 'Outerwear', 'Knitwear', 'Accessories', 'Footwear']
const blankDelivery = { name: '', phone: '', address: '', city: '' }

function App() {
  const [gender, setGender] = useState('')
  const [category, setCategory] = useState('')
  const [result, setResult] = useState(null)
  const [selected, setSelected] = useState(null)
  const [cart, setCart] = useState({})
  const [quote, setQuote] = useState(null)
  const [checkout, setCheckout] = useState(false)
  const [delivery, setDelivery] = useState(blankDelivery)
  const [receipt, setReceipt] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [orderError, setOrderError] = useState('')
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const [catalogVersion, setCatalogVersion] = useState(0)
  const items = Object.values(cart)
  const bagCount = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)

  async function reviewBag() {
    const reviewedCart = cart
    setQuote({ cart: reviewedCart, message: 'Checking availability...' })
    try {
      const response = await fetch('/api/cart/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map(item => ({ product_id: item.id, quantity: item.quantity })),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Could not review bag.')
      setQuote({ cart: reviewedCart, message: 'Bag total confirmed: ' + price.format(data.subtotal) })
    } catch (error) {
      setQuote({ cart: reviewedCart, message: error.message })
    }
  }

  async function placeOrder(event) {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setOrderError('')
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...delivery,
          request_id: requestId,
          payment: 'demo_cod',
          items: items.map(item => ({ product_id: item.id, quantity: item.quantity })),
        }),
      })
      const data = await response.json()
      if (!response.ok) {
        const message = typeof data.detail === 'string' ? data.detail : 'Check your delivery details and try again.'
        throw new Error(message)
      }
      setReceipt(data)
      setCart({})
      setCheckout(false)
      setQuote(null)
      setDelivery(blankDelivery)
      setRequestId(crypto.randomUUID())
      setCatalogVersion(version => version + 1)
    } catch (error) {
      setOrderError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  function changeQuantity(product, amount) {
    if (submitting) return
    setCart(previous => {
      const quantity = (previous[product.id]?.quantity ?? 0) + amount
      if (quantity > product.stock) return previous
      const next = { ...previous }
      if (quantity <= 0) delete next[product.id]
      else next[product.id] = { ...product, quantity }
      return next
    })
  }
  const query = new URLSearchParams()
  if (gender) query.set('gender', gender)
  if (category) query.set('category', category)
  const requestUrl = '/api/products?' + query.toString()

  useEffect(() => {
    const controller = new AbortController()
    async function loadProducts() {
      try {
        const response = await fetch(requestUrl, { signal: controller.signal })
        if (!response.ok) throw new Error('Catalog request failed')
        const products = await response.json()
        setResult({ url: requestUrl, products })
      } catch (error) {
        if (error.name !== 'AbortError') setResult({ url: requestUrl, error: true })
      }
    }
    loadProducts()
    return () => controller.abort()
  }, [requestUrl, catalogVersion])

  const current = result?.url === requestUrl ? result : null
  const visibleProducts = current?.products ?? (!current ? result?.products : null)

  return (
    <>
      <header><a className="wordmark" href="/">Fashion Loft<span>.</span></a><nav aria-label="Main navigation"><a href="#collection">Collection</a><a href="#cart">Bag <span className="bag-count" key={bagCount}>{bagCount}</span></a></nav></header>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <h1>Everyday.<br /><em>Elevated.</em></h1>
            <p>From easy linen to considered tailoring.</p>
            <a className="shop-link" href="#collection">Shop the collection <span aria-hidden="true">↗</span></a>
          </div>
          <div className="hero-photo" role="img" aria-label="Model in an ivory suit in sunlit architecture" />
        </section>
        <section id="collection" className="catalog" aria-labelledby="collection-title">
          <div className="collection-heading">
            <h2 id="collection-title">The collection</h2>
            {current?.products && <p>{current.products.length} {current.products.length === 1 ? "piece" : "pieces"}</p>}
          </div>
          <div className="category-links" aria-label="Shop by category">
            <button type="button" aria-pressed={!category} onClick={() => setCategory('')}>All pieces</button>
            {categories.map(value => (
              <button type="button" key={value} aria-pressed={category === value} onClick={() => setCategory(value)}>{value}</button>
            ))}
          </div>
          <div className="filters">
            <label>Shop for
              <select value={gender} onChange={event => setGender(event.target.value)}>
                <option value="">Everyone</option>
                <option>Men</option>
                <option>Women</option><option>Unisex</option>
              </select>
            </label>
            <label>Category
              <select value={category} onChange={event => setCategory(event.target.value)}>
                <option value="">All categories</option>
                {categories.map(value => <option key={value}>{value}</option>)}

              </select>
            </label>
            <button onClick={() => { setGender(''); setCategory('') }}>Clear filters</button>
          </div>
          {!current && !visibleProducts && <p role="status">Loading products...</p>}
          {current?.error && <p role="alert">The catalog could not load. Refresh to try again.</p>}
          {current?.products?.length === 0 && <p role="status">No products match your filters.</p>}
          <div className="products" aria-busy={!current} data-loading={!current}>
            {visibleProducts?.map((product, index) => (
              <article key={product.id} style={{ "--card-delay": Math.min(index, 5) * 40 + "ms" }}>
                <div className="product-media"><img className="product-photo" src={`/fashion/product-${product.id}.webp`} alt={product.name} loading="lazy" width="512" height="512" /></div>
                <div className="product-copy">
                <p className="category">{product.gender} / {product.category}</p>
                <h3>{product.name}</h3>
                <strong>{price.format(product.price)}</strong>
                <p>{product.stock > 0 ? 'In stock' : 'Out of stock'}</p>
                <div className="actions">
                  <button type="button" onClick={() => setSelected(selected === product.id ? null : product.id)} aria-expanded={selected === product.id}>
                    {selected === product.id ? 'Hide details' : 'View details'}
                  </button>
                  <button type="button" disabled={!current || (cart[product.id]?.quantity ?? 0) >= product.stock} onClick={() => changeQuantity(product, 1)}>
                    Add to bag
                  </button>
                </div>
                {selected === product.id && <p className="product-description">{product.description}</p>}
                </div>
              </article>
            ))}
          </div>
        </section>
        <section id="cart" className="catalog bag" aria-labelledby="bag-title">
          <h2 id="bag-title">Your bag</h2>
          {receipt && (
            <div className="receipt soft-enter" role="status">
              <h3>Demo order placed</h3>
              <p>Order <strong>{receipt.reference}</strong> · {price.format(receipt.total)}</p>
              <ul>{receipt.items.map(item => <li key={item.name}>{item.name} × {item.quantity}</li>)}</ul>
              <a href="#collection">Continue shopping</a>
            </div>
          )}
          {items.length === 0 && <p>{receipt ? "Your bag is ready for another order." : "Your bag is empty."}</p>}
          {items.length > 0 && (
            <>
              <ul>
                {items.map(item => (
                  <li key={item.id}>
                    <span>{item.name} × {item.quantity}</span>
                    <span>{price.format(item.price * item.quantity)}</span>
                    <button type="button" onClick={() => changeQuantity(item, -1)} aria-label={'Remove one ' + item.name}>−</button>
                    <button type="button" disabled={item.quantity >= item.stock} onClick={() => changeQuantity(item, 1)} aria-label={'Add one ' + item.name}>+</button>
                  </li>
                ))}
              </ul>
              <strong>Subtotal {price.format(subtotal)}</strong>
              <div className="actions">
                <button type="button" disabled={submitting} onClick={reviewBag}>Check availability</button>
                <button type="button" disabled={submitting} onClick={() => setCheckout(!checkout)} aria-expanded={checkout}>
                  {checkout ? 'Hide checkout' : 'Continue to checkout'}
                </button>
              </div>
              {quote?.cart === cart && <p role="status">{quote.message}</p>}
              {checkout && (
                <form className="checkout soft-enter" onSubmit={placeOrder}>
                  <h3>Delivery details</h3>
                  <fieldset disabled={submitting}>
                    <label>Full name<input autoComplete="name" name="name" required minLength={2} maxLength={180} value={delivery.name} onChange={event => setDelivery({ ...delivery, name: event.target.value })} /></label>
                    <label>Phone<input type="tel" autoComplete="tel" name="phone" required placeholder="9800000000" value={delivery.phone} onChange={event => setDelivery({ ...delivery, phone: event.target.value })} /></label>
                    <label>Street address<input autoComplete="street-address" name="address" required minLength={2} maxLength={180} value={delivery.address} onChange={event => setDelivery({ ...delivery, address: event.target.value })} /></label>
                    <label>City<input autoComplete="address-level2" name="city" required minLength={2} maxLength={180} value={delivery.city} onChange={event => setDelivery({ ...delivery, city: event.target.value })} /></label>
                  </fieldset>
                  <p className="payment-note"><strong>Cash on delivery · Demo</strong><br />No payment is collected and no items are shipped.</p>
                  {orderError && <p role="alert">{orderError}</p>}
                  <button type="submit" disabled={submitting}>{submitting ? 'Placing order...' : 'Place demo order'}</button>
                </form>
              )}
            </>
          )}
        </section>
      </main>
      <footer><a className="wordmark" href="/">Fashion Loft<span>.</span></a><a href="#collection">Back to collection ↑</a></footer>
    </>
  )
}

createRoot(document.getElementById('root')).render(<App />)





