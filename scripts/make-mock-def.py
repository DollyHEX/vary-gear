# 見学用の子（DollyHEX Pad）の定義を XZ にして、TypeScript の文字にする。
# 本物の Vial と同じく「XZ でちぢめた JSON」を返すため。
import json, lzma, base64, pathlib
here = pathlib.Path(__file__).resolve().parent.parent
d = {
  "name": "DollyHEX Pad",
  "vendorId": "0xD010", "productId": "0x0F00",
  "matrix": {"rows": 4, "cols": 5},
  "layouts": {"keymap": [
    ["0,0", "0,1", "0,2", "0,3", {"x": 0.5}, "0,0\n\n\n\n\n\n\n\n\ne", "0,1\n\n\n\n\n\n\n\n\ne"],
    ["1,0", "1,1", "1,2", "1,3", {"x": 1.0}, "0,4"],
    ["2,0", "2,1", "2,2", "2,3", {"x": 0.5}, "1,0\n\n\n\n\n\n\n\n\ne", "1,1\n\n\n\n\n\n\n\n\ne"],
    ["3,0", "3,1", "3,2", "3,3", {"x": 1.0}, "1,4"],
    [{"x": 4.5}, "2,0\n\n\n\n\n\n\n\n\ne", "2,1\n\n\n\n\n\n\n\n\ne"],
    [{"x": 5.0}, "2,4"]
  ]}
}
raw = json.dumps(d, separators=(",", ":")).encode()
xz = lzma.compress(raw, format=lzma.FORMAT_XZ, check=lzma.CHECK_CRC32)
out = here / "src/transport/mock/mock-def.ts"
out.write_text(
  "// SPDX-License-Identifier: GPL-2.0-or-later\n"
  "// 自動で作ったファイル（scripts/make-mock-def.py）。見学用の子の定義（XZ）。\n"
  f"export const MOCK_DEF_XZ_BASE64 = '{base64.b64encode(xz).decode()}'\n"
  f"export const MOCK_DEF_JSON = {json.dumps(raw.decode())}\n"
)
print(len(raw), len(xz))
