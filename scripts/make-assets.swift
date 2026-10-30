import AppKit
let root=URL(fileURLWithPath:CommandLine.arguments[1])
func save(_ image:NSImage,_ path:String) throws {
  let size=image.size
  let rep=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:Int(size.width),pixelsHigh:Int(size.height),bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:rep)
  image.draw(in:NSRect(origin:.zero,size:size))
  NSGraphicsContext.restoreGraphicsState()
  try rep.representation(using:.png,properties:[:])!.write(to:root.appendingPathComponent(path))
}
let label=NSImage(size:NSSize(width:1000,height:700))
label.lockFocus()
NSColor.white.setFill();NSRect(x:0,y:0,width:1000,height:700).fill()
for (i,text) in ["HEYTEA 喜茶","取餐码 A088","饮品：多肉葡萄"].enumerated(){
  (text as NSString).draw(at:NSPoint(x:80,y:520-i*150),withAttributes:[.font:NSFont.systemFont(ofSize:64),.foregroundColor:NSColor.black])
}
label.unlockFocus()
try save(label,"tests/fixtures/label.png")
if let icon=NSImage(contentsOf:root.appendingPathComponent("design/app-icon.svg")) {
  let image=NSImage(size:NSSize(width:1024,height:1024));image.lockFocus();icon.draw(in:NSRect(x:0,y:0,width:1024,height:1024));image.unlockFocus();try save(image,"design/app-icon-1024.png")
}
