import Foundation
import Vision
import AppKit
let url = URL(fileURLWithPath: CommandLine.arguments[1])
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.recognitionLanguages = ["zh-Hans", "en-US"]
request.usesLanguageCorrection = true
do {
  try VNImageRequestHandler(url: url).perform([request])
  let lines = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
  let data = try JSONSerialization.data(withJSONObject: ["lines": lines])
  print(String(data: data, encoding: .utf8)!)
} catch { fputs("Image recognition failed\n", stderr); exit(1) }
