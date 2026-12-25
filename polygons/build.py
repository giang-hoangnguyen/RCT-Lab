"""Sửa các tệp js lấy từ ncase/polygons sang bản vẽ ô vuông và sinh các khung chơi nhỏ trong play/.
Chạy một lần, từ gốc site:  py -B polygons/build.py <thư_mục_clone_ncase/polygons>
"""
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
SRC = pathlib.Path(sys.argv[1]) / "play"
CELL = {"manual": 2, "automatic": 2, "mini": 3}


def port(name):
    s = (SRC / ("mini" if name == "mini" else name) / f"{name}.js").read_text(encoding="utf-8")
    s = s.replace('var ctx = canvas.getContext("2d");',
                  f'var pixel = Pixel(canvas, {CELL[name]});\nvar ctx = pixel.ctx;', 1)
    s = re.sub(r'"\.\./img/(\w+?)_(square|triangle)(_blink)?\.png"',
               lambda m: f'"../img/{"blink" if m[3] else m[1]}_{m[2]}.png"', s)
    s = s.replace("ctx.clearRect(0,0,canvas.width,canvas.height);", "pixel.clear();", 1)
    s = s.replace("\tfor(var i=0;i<draggables.length;i++){\n\t\tdraggables[i].draw();\n\t}\n",
                  "\tfor(var i=0;i<draggables.length;i++){\n\t\tdraggables[i].draw();\n\t}\n\tpixel.finish();\n", 1)
    s = re.sub(r'\n\s*console\.log\("DONE"\);', "", s)
    assert s.count("pixel.") == 4 - 1, (name, s.count("pixel."))
    if name == "manual":
        s = s.replace("var TILE_SIZE = 55;", "pixel.size(550, 550);\n\nvar TILE_SIZE = 55;", 1)
    if name == "automatic":
        s = s.replace("var NONCONFORM", "pixel.size(600, 600);\n\nvar NONCONFORM", 1)
        s = s.replace("stats_ctx.fillRect(x,y,1,5);",
                      "stats_ctx.fillRect(Math.floor(x/3)*3,Math.round(y/3)*3,3,6);", 1)
        s = s.replace("Math.round(x+35)", "Math.round(x+40)", 1)
        s = s.replace("-119,0", "-120,0", 1).replace("if(isNaN(avg)) debugger;", "", 1)
    if name == "mini":   # khối kiểm tra xong đã bị tắt trong bản gốc
        a = s.index("\t// Done?\n\t/*if(isDone())")
        s = s[:a] + s[s.index("}*/", a) + 3:].lstrip("\n")
    (HERE / "js" / f"{name}.js").write_text(s, encoding="utf-8", newline="\n")


HEAD = """<!doctype html>
<html lang="vi">
<head>
	<meta charset="utf-8">
	<title>{title}</title>
	<link href="../css/play.css" rel="stylesheet">{css}
</head>
<body class="{cls}">
"""


def page(name, title, body, scripts, cls="", css="", inline=""):
    js = "".join(f'<script src="../js/{f}.js"></script>\n' for f in scripts)
    text = HEAD.format(title=title, css=css, cls=cls) + body + "\n" + js + (f"<script>\n{inline}\n</script>\n" if inline else "") + "</body>\n</html>\n"
    (HERE / "play" / f"{name}.html").write_text(text, encoding="utf-8", newline="\n")


def mini(name, title, tile, grid, note="", reset=True, inline="", before=""):
    rows = ",\n\t".join("[" + ",".join(map(str, r)) + "]" for r in grid)
    body = before + '<canvas id="canvas"></canvas>\n' + (f'<div class="note">{note}</div>\n' if note else "")
    if reset:
        body += '<button id="reset" onclick="reset()">làm lại</button>\n'
    body += f"<script>\nvar TILE_SIZE = {tile};\nvar PEEP_SIZE = {tile};\nvar GRID = [\n\t{rows}\n];\n</script>"
    page(name, title, body, ["pixel", "mouse", "mini", "mini_blah"], "mini", inline=inline)


RED = '<b>{}</b>'
BUTTONS = """<button class="ui" id="moving" onclick="START_SIM=!START_SIM; doneBuffer=60; writeStats()"><span class="go">bắt đầu dọn nhà</span><span class="stop">dừng lại</span></button>
			<button class="ui" id="reset" onclick="reset()">bàn mới</button>"""


def auto(name, title, sentence="", extra="", inline="", segregated=False):
    controls = (f'\n\t\t\t<p>{sentence}</p>\n\t\t\t<div id="slider"></div>' if sentence else "") + extra
    body = f"""	<div id="container">
		<canvas id="canvas"></canvas>
		<div id="stats">
			<div id="stats_box">
				<span class="axis-y">mức tách biệt &#8594;</span><span class="axis-x">thời gian &#8594;</span>
				<canvas id="stats_canvas" width="369" height="270"></canvas>
				<div id="stats_text"></div>
			</div>{controls}
			{BUTTONS}
		</div>
	</div>"""
    scripts = ["pixel", "mouse", "automatic"] + (["automatic_start_segregated"] if segregated else []) + (["doubleslider"] if sentence else [])
    page(name, title, body, scripts, "auto", inline=inline)


def slider(values, right, nonconform):
    set2 = '\n\t\twindow.NONCONFORM = values[1];\n\t\tdocument.getElementById("nonconform_text").textContent = Math.round(NONCONFORM*100)+"%";' if nonconform else ""
    return f"""new DoubleSlider(document.getElementById("slider"),{{
	backgrounds:[{{color:"#777",icon:"../img/ds_sad.png"}},{{color:"#bbb",icon:"../img/ds_happy.png"}},{{color:"{right}",icon:"../img/ds_sad.png"}}],
	values:[{values}],
	onChange:function(values){{
		window.BIAS = values[0];
		document.getElementById("bias_text").textContent = Math.round(BIAS*100)+"%";{set2}
		START_SIM = false;
		writeStats();
	}}
}});"""


LESS = 'Tôi sẽ chuyển đi nếu <b>chưa tới <span id="bias_text">33%</span></b> hàng xóm giống tôi.'
BOTH = 'Tôi sẽ chuyển đi nếu số hàng xóm giống tôi <b>dưới <span id="bias_text">33%</span></b> hoặc <b>trên <span id="nonconform_text">100%</span></b>.'

if __name__ == "__main__":
    for n in CELL:
        port(n)

    page("manual", "Tự tay xếp chỗ", '\t<canvas id="canvas"></canvas>\n\t<button class="ui" id="reset" onclick="reset()">bàn mới</button>',
         ["pixel", "mouse", "manual"], "manual")

    mini("mini_intro", "Kéo thử", 65, [[1,1,1,0,0,0,0,0,0,2,1,2],[1,1,1,0,0,0,0,0,0,1,2,1],[1,1,2,0,0,0,0,0,0,0,1,2],[1,1,1,0,0,0,0,0,0,1,2,1],[1,1,1,0,0,0,0,0,0,2,1,2]],
         before='<div class="drag">kéo thả<i></i>mấy bạn đang buồn</div>\n', inline="window.IS_IN_SIGHT = true;")
    mini("mini_unhappy", "Buồn", 80, [[1,0,1],[1,2,1],[1,0,2]], "<b>Buồn:</b> chỉ 1 trong 6 hàng xóm giống mình, chưa tới 1/3.", False)
    mini("mini_happy", "Vui", 80, [[1,0,1],[1,2,1],[2,0,2]], "<b>Vui:</b> 2 trong 6 hàng xóm giống mình, vừa đúng 1/3.", False)
    mini("mini_bored", "Nhạt", 80, [[2,0,2],[2,2,2],[2,0,2]], "<b>Chán:</b> hàng xóm ai cũng giống mình (không có hàng xóm thì cũng chán).", False)
    mini("mini_neighborhood", "Khu phố", 60, [[2,2,2,2,2,2,1,1,1,1,1,1],[2,2,0,1,2,2,1,1,2,0,1,1],[2,2,2,2,2,2,1,1,1,1,1,1]])
    mini("mini_checkerboard", "Bàn cờ", 60, [[1,1,2,1,2,1,2,1,2,1,2,0],[1,2,1,2,1,2,1,2,1,2,1,2],[1,1,2,1,2,1,2,1,2,1,2,0]])
    ring = [[1,2,1],[2,0,2],[1,2,1]]
    mini("mini_bias_1", "Ngưỡng 33%", 100, ring, "Muốn chuyển đi khi <b>chưa tới 33%</b><br>hàng xóm giống mình")
    mini("mini_bias_2", "Ngưỡng 50%", 100, ring, "Muốn chuyển đi khi <b>chưa tới 50%</b><br>hàng xóm giống mình", inline="BIAS = 0.50;")
    mini("mini_nonconform", "Quá giống nhau", 80, [[1,1,0,2,2]] * 4, "Muốn chuyển đi khi <b>hơn 90%</b><br>hàng xóm giống mình", inline="NONCONFORM = 0.90;\nBIAS = 0.00;")
    mini("mini_ending", "Kết", 75, [[2,1,2,1,2,1,2,1]], "", False, "NONCONFORM = 0.90;\nBIAS = 0.00;")
    coop = (HERE / "js/cooperate.js").read_text(encoding="utf-8")
    mini("mini_cooperate", "Hộp tình bạn", 80, [[2,0,0,0,0,0,0,0,0,1],[1,0,0,0,0,0,0,0,0,2]], before='<img class="friendship" src="../img/friendship.png" alt="">\n<script>window.SHIFT_Y = 30;</script>\n', inline=coop.strip())

    auto("automatic", "Tự chuyển nhà")
    auto("automatic2", "Chỉnh thiên kiến", LESS, inline=slider("0.33,1.02", "#2095dc", False))
    auto("automatic3", "Bắt đầu từ chia rẽ", LESS, inline="doneBuffer = -1;\n" + slider("0.33,1.02", "#2095dc", False), segregated=True)
    auto("automatic4", "Đòi hỏi đa dạng", BOTH, inline="doneBuffer = -1;\n" + slider("0.10,0.80", "#777", True), segregated=True)
    auto("sandbox", "Sân chơi", BOTH, """
			<p>Tỉ lệ Tam Giác : Vuông là <b><span id="ratio_text_triangles">50</span>:<span id="ratio_text_squares">50</span></b>, bàn trống <b id="empty_text">20%</b>.</p>
			<div id="slider2"></div>""", "window.PICK_UP_ANYONE = true;\n" + slider("0.20,0.80", "#777", True) + """
new DoubleSlider(document.getElementById("slider2"),{
	backgrounds:[{color:"#FFDD56",icon:"../img/ds_happy.png"},{color:"#567DFF",icon:"../img/ds_happy.png"},{color:"#000",icon:"../img/ds_sad.png"}],
	values:[0.40,0.80],
	onChange:function(values){
		// kéo hết về 0 vẫn chừa ít nhất 2% có người
		var full = Math.max(values[1],0.02);
		window.EMPTINESS = 1-full;
		window.RATIO_TRIANGLES = Math.min(1,values[0]/full);
		window.RATIO_SQUARES = 1-RATIO_TRIANGLES;
		START_SIM = false;
		document.getElementById("ratio_text_triangles").textContent = Math.round(RATIO_TRIANGLES*100);
		document.getElementById("ratio_text_squares").textContent = Math.round(RATIO_SQUARES*100);
		document.getElementById("empty_text").textContent = Math.round(EMPTINESS*100)+"%";
	},
	onLetGo:function(){ reset(); }
});""")
