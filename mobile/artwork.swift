import AppKit
let assets = "ios/App/App/Assets.xcassets/"
guard let logo = NSImage(contentsOfFile: "www/assets/app-icon-512.png") else { fatalError("Missing icon") }
func render(_ size: Int, _ width: CGFloat, _ file: String) throws {
    let image = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size,
        bitsPerSample: 8, samplesPerPixel: 3, hasAlpha: false, isPlanar: false,
        colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: image)!
    NSGraphicsContext.current?.imageInterpolation = .high
    let side = CGFloat(size)
    NSColor(srgbRed: 7/255, green: 18/255, blue: 83/255, alpha: 1).setFill()
    NSBezierPath(rect: NSRect(x: 0, y: 0, width: side, height: side)).fill()
    let start = (side - width) / 2
    logo.draw(in: NSRect(x: start, y: start, width: width, height: width))
    NSGraphicsContext.restoreGraphicsState()
    try image.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: assets + file))
}
try render(1024, 1024, "AppIcon.appiconset/AppIcon-512@2x.png")
for suffix in ["", "-1", "-2"] {
    try render(2732, 840, "Splash.imageset/splash-2732x2732" + suffix + ".png")
}
