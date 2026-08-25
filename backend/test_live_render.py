import urllib.request, json, time

url = "https://vishwa-ai-backend.onrender.com/api/analyze-product"
payload = {
    "title": "boAt Rockerz 450 Bluetooth On Ear Headphones with Mic",
    "price": "INR 1,499",
    "rating": "4.2 out of 5 stars (125,000 ratings)",
    "seller": "Appario Retail Private Ltd",
    "url": "https://www.amazon.in/dp/B07PR1CL3S",
    "reviews": ["Great battery life and sound quality", "Value for money product"]
}

data = json.dumps(payload).encode("utf-8")
req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})

print("Connecting to live Render Cloud Backend...")
t0 = time.time()
with urllib.request.urlopen(req, timeout=30) as resp:
    latency = time.time() - t0
    body = resp.read().decode("utf-8")
    res = json.loads(body)
    print(f"[SUCCESS] Render Live Latency: {latency:.2f}s")
    print(f"Status Code: {resp.status}")
    print(f"Trust Score: {res.get('score')}")
    print(f"Verdict: {res.get('verdict')}")
    print(f"Summary: {res.get('summary')}")
    print(f"Pros: {res.get('pros')}")
