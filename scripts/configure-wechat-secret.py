"""Enter AppSecret locally without echo, command-line arguments, or a plaintext file."""
import json
import getpass
import pathlib
import re
import subprocess

root = pathlib.Path(__file__).resolve().parents[1]
secret = getpass.getpass('粘贴本小程序 AppSecret（输入不显示，按回车提交）：').strip()
if not re.fullmatch(r'[A-Za-z0-9]{32}', secret):
    raise SystemExit('格式不正确，未保存；请核对微信后台生成的 AppSecret')
result = subprocess.run(
    ['npx', 'wrangler', 'secret', 'put', 'WECHAT_APP_SECRET', '--config', 'cloudflare/wrangler.jsonc'],
    cwd=root, input=secret+'\n', text=True, capture_output=True,
)
secret = None
if result.returncode:
    raise SystemExit('配置失败，密钥未写入本地文件；请检查 Wrangler 登录或网络后重试')
check = subprocess.run(
    ['npx', 'wrangler', 'secret', 'list', '--config', 'cloudflare/wrangler.jsonc'],
    cwd=root, text=True, capture_output=True,
)
try:
    saved = check.returncode == 0 and any(item.get('name') == 'WECHAT_APP_SECRET' for item in json.loads(check.stdout))
except (ValueError, TypeError, AttributeError):
    saved = False
if not saved:
    raise SystemExit('写入后未能核实密钥，请告知此提示；不要发送密钥')
print('AppSecret 已保存到 Cloudflare Worker 的加密 Secret，并核实存在，不含在源码中')
