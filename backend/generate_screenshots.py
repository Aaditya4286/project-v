import os
from PIL import Image, ImageDraw, ImageFont

os.makedirs('store_assets', exist_ok=True)

def create_screenshot_1():
    # 1280x800 exact dimensions, 24-bit RGB (no alpha)
    img = Image.new('RGB', (1280, 800), (15, 17, 23))
    draw = ImageDraw.Draw(img)

    # Background gradient
    for y in range(800):
        ratio = y / 800
        r = int(18 * (1 - ratio) + 12 * ratio)
        g = int(20 * (1 - ratio) + 14 * ratio)
        b = int(29 * (1 - ratio) + 24 * ratio)
        draw.line([(0, y), (1280, y)], fill=(r, g, b))

    # Browser Top Navigation Bar Mock
    draw.rectangle([(0, 0), (1280, 52)], fill=(24, 27, 36))
    draw.ellipse([(16, 20), (28, 32)], fill=(239, 68, 68))
    draw.ellipse([(34, 20), (46, 32)], fill=(245, 158, 11))
    draw.ellipse([(52, 20), (64, 32)], fill=(16, 185, 129))
    
    # URL Bar
    draw.rounded_rectangle([(80, 12), (900, 40)], radius=6, fill=(35, 39, 52))
    draw.text((100, 18), "https://www.amazon.in/dp/B07PR1CL3S (boAt Rockerz 450 Bluetooth Headphones)", fill=(180, 185, 200))

    # Left Side: Product Page Simulation
    draw.rounded_rectangle([(60, 90), (760, 750)], radius=12, fill=(21, 24, 33), outline=(40, 45, 60))
    # Product Image box
    draw.rounded_rectangle([(90, 120), (360, 420)], radius=8, fill=(28, 32, 44), outline=(50, 55, 75))
    draw.text((160, 260), "[ Product Image ]", fill=(120, 125, 145))
    
    # Product Meta
    draw.text((390, 125), "boAt Rockerz 450 Bluetooth On Ear Headphones with Mic", fill=(245, 245, 250))
    draw.text((390, 155), "Visit the boAt Store  |  4.2 ★★★★☆ (125,000+ ratings)", fill=(167, 139, 250))
    draw.text((390, 195), "₹1,499.00", fill=(52, 211, 153))
    draw.text((490, 200), "M.R.P.: ₹3,990.00 (-62%)", fill=(140, 145, 160))
    draw.text((390, 235), "Fulfilled by Amazon • FREE Fast Delivery", fill=(96, 165, 250))
    
    # Mock Description lines
    for i, offset in enumerate([280, 310, 340, 370]):
        draw.rounded_rectangle([(390, offset), (730, offset + 12)], radius=4, fill=(35, 40, 55))

    # Buy Box
    draw.rounded_rectangle([(90, 460), (730, 580)], radius=8, fill=(25, 29, 40), outline=(45, 50, 68))
    draw.text((110, 480), "Sold by: Appario Retail Private Ltd (Authorized Merchant)", fill=(220, 225, 235))
    draw.text((110, 510), "Return Policy: 7 Days Replacement  |  Warranty: 1 Year Brand Warranty", fill=(156, 163, 175))
    draw.rounded_rectangle([(110, 540), (280, 570)], radius=6, fill=(234, 179, 8))
    draw.text((140, 548), "Add to Cart", fill=(0, 0, 0))

    # Right Side: Injected Vishwa AI Scanner Card
    draw.rounded_rectangle([(810, 90), (1220, 750)], radius=16, fill=(13, 15, 20), outline=(139, 92, 246), width=2)
    
    # Scanner Header
    draw.rounded_rectangle([(810, 90), (1220, 145)], radius=16, fill=(21, 24, 33))
    draw.text((835, 108), "✨ Vishwa AI Scanner", fill=(192, 132, 252))
    
    # Instant Verdict Hero Box
    draw.rounded_rectangle([(830, 160), (1200, 230)], radius=10, fill=(21, 24, 33), outline=(50, 55, 75))
    # Score circle
    draw.ellipse([(845, 172), (895, 222)], fill=(16, 185, 129), outline=(52, 211, 153), width=2)
    draw.text((860, 188), "96", fill=(255, 255, 255))
    draw.text((910, 175), "RECOMMENDED BUY  •  🛡️ 7-Day Replacement", fill=(52, 211, 153))
    draw.text((910, 198), "Highly Recommended", fill=(255, 255, 255))

    # Summary sub-card
    draw.rounded_rectangle([(830, 240), (1200, 290)], radius=8, fill=(20, 40, 30), outline=(16, 185, 129))
    draw.text((842, 252), "Verified merchant profile with platform-backed fulfillment.", fill=(167, 243, 208))
    draw.text((842, 268), "Strong authentic review distribution matches pricing norms.", fill=(167, 243, 208))

    # Highlights box
    draw.rounded_rectangle([(830, 300), (1200, 395)], radius=8, fill=(21, 24, 33), outline=(45, 50, 68))
    draw.text((842, 310), "⚡ KEY DECISION HIGHLIGHTS", fill=(192, 132, 252))
    draw.text((842, 332), "✓ Platform-fulfilled reliable shipping & returns", fill=(52, 211, 153))
    draw.text((842, 352), "✓ 125,000+ verified customer rating maturity", fill=(52, 211, 153))
    draw.text((842, 372), "✓ Verified manufacturer warranty valid for 1 Year", fill=(52, 211, 153))

    # 2x2 Grid Metrics
    # Seller
    draw.rounded_rectangle([(830, 405), (1010, 475)], radius=8, fill=(21, 24, 33), outline=(45, 50, 68))
    draw.text((840, 412), "🛡️ SELLER", fill=(156, 163, 175))
    draw.text((920, 412), "VERIFIED", fill=(167, 139, 250))
    draw.text((840, 432), "Appario Retail Pvt Ltd", fill=(230, 235, 245))
    draw.text((840, 450), "Authorized distributor", fill=(140, 145, 160))

    # Price
    draw.rounded_rectangle([(1020, 405), (1200, 475)], radius=8, fill=(21, 24, 33), outline=(45, 50, 68))
    draw.text((1030, 412), "💰 PRICE", fill=(156, 163, 175))
    draw.text((1110, 412), "FAIR VALUE", fill=(96, 165, 250))
    draw.text((1030, 432), "₹1,499.00", fill=(230, 235, 245))
    draw.text((1030, 450), "Matches retail average", fill=(140, 145, 160))

    # Reviews
    draw.rounded_rectangle([(830, 485), (1010, 555)], radius=8, fill=(21, 24, 33), outline=(45, 50, 68))
    draw.text((840, 492), "⭐ REVIEWS", fill=(156, 163, 175))
    draw.text((940, 492), "HIGH", fill=(52, 211, 153))
    draw.text((840, 512), "88% Authentic", fill=(230, 235, 245))
    draw.text((840, 530), "125k ratings sample", fill=(140, 145, 160))

    # Community
    draw.rounded_rectangle([(1020, 485), (1200, 555)], radius=8, fill=(21, 24, 33), outline=(45, 50, 68))
    draw.text((1030, 492), "👥 COMMUNITY", fill=(156, 163, 175))
    draw.text((1130, 492), "0 FLAGS", fill=(52, 211, 153))
    draw.text((1030, 512), "No scam reports", fill=(230, 235, 245))
    draw.text((1030, 530), "Community verified", fill=(140, 145, 160))

    # Why this verdict?
    draw.rounded_rectangle([(830, 565), (1200, 660)], radius=8, fill=(26, 22, 38), outline=(139, 92, 246))
    draw.text((842, 575), "WHY THIS VERDICT? (95% Confidence)", fill=(192, 132, 252))
    draw.text((842, 598), "The item demonstrates high manufacturer credibility with", fill=(229, 231, 235))
    draw.text((842, 616), "platform-backed logistics, stable pricing, and mature authentic", fill=(229, 231, 235))
    draw.text((842, 634), "buyer ratings across long tenure on the platform.", fill=(229, 231, 235))

    # Action Bar
    draw.rounded_rectangle([(830, 675), (1010, 715)], radius=6, fill=(35, 38, 52), outline=(60, 65, 85))
    draw.text((865, 688), "📋 Share Report", fill=(220, 225, 235))
    draw.rounded_rectangle([(1020, 675), (1200, 715)], radius=6, fill=(35, 38, 52), outline=(60, 65, 85))
    draw.text((1055, 688), "🚩 Report Listing", fill=(220, 225, 235))

    out_path = 'store_assets/screenshot1_amazon_1280x800.png'
    img.save(out_path, 'PNG')
    print(f'Generated: {out_path} ({img.size[0]}x{img.size[1]})')

def create_screenshot_2():
    # 1280x800 exact dimensions, 24-bit RGB (no alpha)
    img = Image.new('RGB', (1280, 800), (15, 17, 23))
    draw = ImageDraw.Draw(img)

    # Background gradient
    for y in range(800):
        ratio = y / 800
        r = int(22 * (1 - ratio) + 14 * ratio)
        g = int(20 * (1 - ratio) + 14 * ratio)
        b = int(32 * (1 - ratio) + 26 * ratio)
        draw.line([(0, y), (1280, y)], fill=(r, g, b))

    # Browser Top Navigation Bar Mock
    draw.rectangle([(0, 0), (1280, 52)], fill=(24, 27, 36))
    draw.ellipse([(16, 20), (28, 32)], fill=(239, 68, 68))
    draw.ellipse([(34, 20), (46, 32)], fill=(245, 158, 11))
    draw.ellipse([(52, 20), (64, 32)], fill=(16, 185, 129))
    
    # URL Bar
    draw.rounded_rectangle([(80, 12), (900, 40)], radius=6, fill=(35, 39, 52))
    draw.text((100, 18), "https://www.flipkart.com/p/artificial-plant-led-lights", fill=(180, 185, 200))

    # Left Side: Product Page Simulation
    draw.rounded_rectangle([(60, 90), (760, 750)], radius=12, fill=(21, 24, 33), outline=(40, 45, 60))
    # Product Image box
    draw.rounded_rectangle([(90, 120), (360, 420)], radius=8, fill=(28, 32, 44), outline=(50, 55, 75))
    draw.text((150, 260), "[ Unverified Listing ]", fill=(248, 113, 113))
    
    # Product Meta
    draw.text((390, 125), "7ft Artificial Money Plant Vine with LED Lights", fill=(245, 245, 250))
    draw.text((390, 155), "Seller: Unknown3rdParty  |  3.4 ★★★☆☆ (42 ratings)", fill=(251, 191, 36))
    draw.text((390, 195), "₹110.00", fill=(248, 113, 113))
    draw.text((480, 200), "M.R.P.: ₹999.00 (-89% Fake Discount)", fill=(140, 145, 160))
    draw.text((390, 235), "⚠️ Non-Returnable Item Policy", fill=(239, 68, 68))
    
    # Mock Description lines
    for i, offset in enumerate([280, 310, 340, 370]):
        draw.rounded_rectangle([(390, offset), (730, offset + 12)], radius=4, fill=(35, 40, 55))

    # Right Side: Injected Vishwa AI Scanner Card with Caution & Safer Alternatives
    draw.rounded_rectangle([(810, 90), (1220, 750)], radius=16, fill=(13, 15, 20), outline=(245, 158, 11), width=2)
    
    # Scanner Header
    draw.rounded_rectangle([(810, 90), (1220, 145)], radius=16, fill=(21, 24, 33))
    draw.text((835, 108), "✨ Vishwa AI Scanner", fill=(192, 132, 252))
    
    # Instant Verdict Hero Box (Caution)
    draw.rounded_rectangle([(830, 160), (1200, 230)], radius=10, fill=(21, 24, 33), outline=(50, 55, 75))
    # Score circle
    draw.ellipse([(845, 172), (895, 222)], fill=(245, 158, 11), outline=(251, 191, 36), width=2)
    draw.text((860, 188), "58", fill=(255, 255, 255))
    draw.text((910, 175), "PROCEED WITH CAUTION  •  ⚠️ Non-Returnable", fill=(251, 191, 36))
    draw.text((910, 198), "Caution / Low Trust Seller", fill=(255, 255, 255))

    # Summary sub-card
    draw.rounded_rectangle([(830, 240), (1200, 290)], radius=8, fill=(40, 30, 20), outline=(245, 158, 11))
    draw.text((842, 252), "Unverified seller profile with inflated fake discount.", fill=(253, 230, 138))
    draw.text((842, 268), "Non-returnable policy detected on budget lighting.", fill=(253, 230, 138))

    # Safer Alternative Box
    draw.rounded_rectangle([(830, 300), (1200, 480)], radius=10, fill=(35, 25, 50), outline=(192, 132, 252), width=2)
    draw.text((845, 312), "💡 SAFER CURATED ALTERNATIVE", fill=(253, 224, 71))
    draw.text((845, 338), "TIED RIBBONS / CraftVatika (Amazon Fulfilled)", fill=(255, 255, 255))
    draw.text((845, 360), "Price: ₹249.00  •  4.3 ★★★★☆ (3,500+ ratings)", fill=(167, 139, 250))
    draw.text((845, 385), "Why Safer: Platform-fulfilled shipping with hassle-free", fill=(209, 213, 219))
    draw.text((845, 403), "7-day return policy and copper wire durability guarantee.", fill=(209, 213, 219))
    
    # View Listing Button
    draw.rounded_rectangle([(845, 430), (1010, 465)], radius=6, fill=(124, 58, 237))
    draw.text((875, 442), "View Listing →", fill=(255, 255, 255))

    # 2x2 Grid Metrics (Caution state)
    draw.rounded_rectangle([(830, 495), (1010, 565)], radius=8, fill=(21, 24, 33), outline=(45, 50, 68))
    draw.text((840, 502), "🛡️ SELLER", fill=(156, 163, 175))
    draw.text((915, 502), "UNVERIFIED", fill=(248, 113, 113))
    draw.text((840, 522), "New 3rd-party seller", fill=(230, 235, 245))
    draw.text((840, 540), "No platform guarantee", fill=(140, 145, 160))

    draw.rounded_rectangle([(1020, 495), (1200, 565)], radius=8, fill=(21, 24, 33), outline=(45, 50, 68))
    draw.text((1030, 502), "💰 PRICE", fill=(156, 163, 175))
    draw.text((1100, 502), "FAKE DISCOUNT", fill=(245, 158, 11))
    draw.text((1030, 522), "₹110 (-89% MRP)", fill=(230, 235, 245))
    draw.text((1030, 540), "Inflated initial tag", fill=(140, 145, 160))

    # Action Bar
    draw.rounded_rectangle([(830, 675), (1010, 715)], radius=6, fill=(35, 38, 52), outline=(60, 65, 85))
    draw.text((865, 688), "📋 Share Report", fill=(220, 225, 235))
    draw.rounded_rectangle([(1020, 675), (1200, 715)], radius=6, fill=(35, 38, 52), outline=(60, 65, 85))
    draw.text((1055, 688), "🚩 Report Listing", fill=(220, 225, 235))

    out_path = 'store_assets/screenshot2_flipkart_1280x800.png'
    img.save(out_path, 'PNG')
    print(f'Generated: {out_path} ({img.size[0]}x{img.size[1]})')

if __name__ == '__main__':
    create_screenshot_1()
    create_screenshot_2()
    print('All Chrome Store 1280x800 screenshots generated successfully!')
