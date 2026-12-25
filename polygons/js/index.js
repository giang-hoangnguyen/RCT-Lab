// Khung chơi nào khuất màn hình thì tạm dừng
window.addEventListener("load", function(){
	var watch = new IntersectionObserver(function(list){
		list.forEach(function(e){ e.target.contentWindow.IS_IN_SIGHT = e.isIntersecting; });
	});
	document.querySelectorAll("iframe").forEach(function(f){ watch.observe(f); });
});

// Đám hình đứng hai bên màn đầu và màn cuối, đưa chuột lại gần thì lắc mạnh hơn
function Crowd(canvas, face, colorOf, middle){

	var pixel = Pixel(canvas, 3), ctx = pixel.ctx, images = {};
	pixel.size(1280, 300);
	["square","triangle","pentagon"].forEach(function(kind){
		images[kind] = new Image();
		if(kind!="pentagon" || face=="big") images[kind].src = "img/"+face+"_"+kind+".png";
	});

	var mouse = {x:-999, y:-999}, swingers = [];
	function add(x, y, kind, lean){
		swingers.push({x:x, y:y, kind:kind, swing:x*0.1, lean:lean});
	}
	for(var i=0;i<1280;i+=50){
		var t = (i-640)/640, right = i>640;
		var n = Math.ceil(t*t*(right ? 4 : 7));
		for(var j=0;j<=n;j++){
			var x = i+Math.random()*20-10, tx = (x-640)/640;
			if(x>500 && x<780) continue;
			add(x, 220-170*tx*tx+j*(right ? 50 : 30)+Math.random()*20-10, colorOf(x, i==1100 && j==n), Math.random()*0.2-0.1);
		}
	}
	add(610, 210, middle[0], 0);
	add(670, 210, middle[1], 0);
	swingers.sort(function(a,b){ return a.y-b.y; });

	window.addEventListener("mousemove", function(event){
		var r = canvas.getBoundingClientRect();
		mouse.x = event.clientX-r.left;
		mouse.y = event.clientY-r.top;
	});

	(function loop(){
		requestAnimationFrame(loop);
		var r = canvas.getBoundingClientRect();
		if(r.bottom<0 || r.top>innerHeight) return;
		pixel.clear();
		swingers.forEach(function(s){
			var near = 1-Math.hypot(mouse.x-s.x, mouse.y-s.y)/300;
			s.swing += 0.05+0.3*Math.max(0,near);
			ctx.save();
			ctx.translate(s.x, s.y+20);
			ctx.rotate(s.lean+Math.sin(s.swing)*Math.PI*0.05);
			if(images[s.kind].naturalWidth) ctx.drawImage(images[s.kind],-30,-50,60,60);
			ctx.restore();
		});
		pixel.finish();
	})();

}

// Lúc đầu mỗi phe một bên, lúc cuối đứng lẫn vào nhau và có thêm một bạn mới
Crowd(document.getElementById("intro_crowd"), "meh", function(x){ return x>640 ? "square" : "triangle"; }, ["triangle","square"]);
Crowd(document.getElementById("outro_crowd"), "big", function(x, guest){
	return guest ? "pentagon" : Math.random()<0.5 ? "square" : "triangle";
}, ["triangle","square"]);
