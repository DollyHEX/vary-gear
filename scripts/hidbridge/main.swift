// SPDX-License-Identifier: GPL-2.0-or-later
// Vary Gear 開発用の「橋」：Mac の IOKit（はじめから入っている）で Raw HID を 1 通ずつ送って受ける。
// テストで、本物のキーボードに Vary Gear の読みこみ係をつなぐためだけのもの。サイトには入らない。
//
//   hidbridge list                       … Raw HID（0xFF60/0x61）の子を一覧（読むだけ）
//   hidbridge serve <locationID>         … 標準入力の16進（32バイト）を送り、返事を16進で出す
//   hidbridge serve <locationID> --allow-write-key
//                                         … キー1個・ダイヤル1個を書く命令だけ追加で通す（イエローのテスト用）
//
// 関所：ここでも「送っていい命令の表」を持つ。表にない命令は送らずに ERR を返す。

import Foundation
import IOKit.hid

let REPORT = 32
var inbox: [UInt8]? = nil
var inputBuffer = [UInt8](repeating: 0, count: 64)

func allowed(_ d: [UInt8], write: Bool, unlock: Bool) -> Bool {
  guard d.count == REPORT else { return false }
  switch d[0] {
  case 0x01, 0x11, 0x12, 0x0C, 0x0D, 0x0E: return true  // 版・レイヤー数・割り当て・マクロ数/大きさ/中身（読む）
  case 0x02: return d[1] == 0x02 || d[1] == 0x03 // レイアウトの選択肢・スイッチの状態（読む）
  case 0x08: return d[1] == 0x40 || d[1] == 0x41 || d[1] == 0x42 // VialRGB の情報（読む）
  case 0x05: return write // キー1個を書く
  case 0xFE:
    switch d[1] {
    case 0x00, 0x01, 0x02, 0x03, 0x05, 0x09, 0x0A: return true
    case 0x0D: return [0x00, 0x01, 0x03, 0x05, 0x07].contains(d[2]) // 数・タップダンス・コンボ・KO・AR を読む
    case 0x04: return write // ダイヤル1個を書く
    case 0x06, 0x07: return unlock // 鍵をあける（長押しは人の手で）
    default: return false
    }
  default: return false
  }
}

func hex(_ b: [UInt8]) -> String { b.map { String(format: "%02x", $0) }.joined() }
func unhex(_ s: String) -> [UInt8]? {
  let t = s.trimmingCharacters(in: .whitespacesAndNewlines)
  guard t.count % 2 == 0 else { return nil }
  var out: [UInt8] = []
  var i = t.startIndex
  while i < t.endIndex {
    let j = t.index(i, offsetBy: 2)
    guard let v = UInt8(t[i..<j], radix: 16) else { return nil }
    out.append(v)
    i = j
  }
  return out
}

func prop(_ d: IOHIDDevice, _ k: String) -> Any? { IOHIDDeviceGetProperty(d, k as CFString) }

let manager = IOHIDManagerCreate(kCFAllocatorDefault, IOOptionBits(kIOHIDOptionsTypeNone))
IOHIDManagerSetDeviceMatching(manager, [kIOHIDDeviceUsagePageKey: 0xFF60, kIOHIDDeviceUsageKey: 0x61] as CFDictionary)
IOHIDManagerOpen(manager, IOOptionBits(kIOHIDOptionsTypeNone))
let devices = (IOHIDManagerCopyDevices(manager) as? Set<IOHIDDevice>) ?? []

let args = CommandLine.arguments
if args.count >= 2 && args[1] == "list" {
  for d in devices {
    let loc = (prop(d, kIOHIDLocationIDKey) as? Int) ?? -1
    let name = (prop(d, kIOHIDProductKey) as? String) ?? "?"
    let vid = (prop(d, kIOHIDVendorIDKey) as? Int) ?? 0
    let pid = (prop(d, kIOHIDProductIDKey) as? Int) ?? 0
    let serial = (prop(d, kIOHIDSerialNumberKey) as? String) ?? ""
    print("{\"location\": \(loc), \"name\": \"\(name)\", \"vid\": \(vid), \"pid\": \(pid), \"serial\": \"\(serial)\"}")
  }
  exit(0)
}

guard args.count >= 3, args[1] == "serve", let loc = Int(args[2]) else {
  FileHandle.standardError.write("使いかた: hidbridge list | hidbridge serve <locationID> [--allow-write-key]\n".data(using: .utf8)!)
  exit(2)
}
let allowWrite = args.contains("--allow-write-key")
let allowUnlock = args.contains("--allow-unlock")
guard let dev = devices.first(where: { (prop($0, kIOHIDLocationIDKey) as? Int) == loc }) else {
  print("ERR no-device")
  exit(3)
}
guard IOHIDDeviceOpen(dev, IOOptionBits(kIOHIDOptionsTypeNone)) == kIOReturnSuccess else {
  print("ERR open-failed")
  exit(4)
}
let cb: IOHIDReportCallback = { _, _, _, _, _, report, length in
  inbox = Array(UnsafeBufferPointer(start: report, count: length))
}
IOHIDDeviceRegisterInputReportCallback(dev, &inputBuffer, inputBuffer.count, cb, nil)
IOHIDDeviceScheduleWithRunLoop(dev, CFRunLoopGetCurrent(), CFRunLoopMode.defaultMode.rawValue)
print("READY")
fflush(stdout)

while let line = readLine() {
  guard let req = unhex(line), req.count == REPORT else { print("ERR bad-input"); fflush(stdout); continue }
  guard allowed(req, write: allowWrite, unlock: allowUnlock) else { print("ERR not-allowed"); fflush(stdout); continue }
  inbox = nil
  let r = req.withUnsafeBufferPointer { p in
    IOHIDDeviceSetReport(dev, kIOHIDReportTypeOutput, 0, p.baseAddress!, REPORT)
  }
  if r != kIOReturnSuccess { print("ERR send-failed"); fflush(stdout); continue }
  let deadline = Date().addingTimeInterval(1.5)
  while inbox == nil && Date() < deadline { CFRunLoopRunInMode(CFRunLoopMode.defaultMode, 0.01, true) }
  if let got = inbox { print(hex(Array(got.prefix(REPORT)))) } else { print("ERR timeout") }
  fflush(stdout)
}
IOHIDDeviceClose(dev, IOOptionBits(kIOHIDOptionsTypeNone))
