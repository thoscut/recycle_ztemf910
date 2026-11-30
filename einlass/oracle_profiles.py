import sys, json, types
from pathlib import Path
# schwere Import-Kette stubben (js_text_bauen braucht sie nicht)
stub = types.ModuleType("reassemble"); stub.pruefsumme = lambda *a, **k: None
sys.modules["reassemble"] = stub
TOOLS = Path(r"M:\Cloud\NC-EMC\stagenow\tools")
sys.path.insert(0, str(TOOLS))
from make_barcodes import js_text_bauen
PROF = TOOLS.parent / "profile"
URL = "http://192.168.25.1/dwprofile_pretixEMC.zip"
def build(xmlname, secret=""):
    xml = (PROF / xmlname).read_text(encoding="utf-8").replace("TODO", URL)
    return js_text_bauen(xml, lambda typ, name: secret)
out = {}
for key, args in {"datawedge": ("datawedge_vorlage.xml",), "wlan": ("wlan_vorlage.xml", "TestPass1234")}.items():
    try: out[key] = build(*args)
    except Exception as e: out[key+"_error"] = repr(e)
Path("oracle_out.json").write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding="utf-8")
for k, v in out.items(): print(f"=== {k} ===\n{v}\n")
