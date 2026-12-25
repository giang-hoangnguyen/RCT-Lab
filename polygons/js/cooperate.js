// Đưa cả bốn bạn vào hộp thì pháo giấy rơi
pixel.size(810, 230);
var confettis = [];

function render(){

	if(assetsLeft>0) return;

	pixel.clear();
	ctx.save();
	ctx.translate(0,SHIFT_Y);

	Mouse.isOverDraggable = IS_PICKING_UP;
	draggables.forEach(function(d){
		d.update();
		if(d.shaking && Math.abs(Mouse.x-d.x)<PEEP_SIZE/2 && Math.abs(Mouse.y-d.y)<PEEP_SIZE/2) Mouse.isOverDraggable = true;
	});
	draggables.forEach(function(d){ d.draw(); });

	lastMouseX = Mouse.x;
	lastMouseY = Mouse.y;

	if(isDone() && confettis.length==0){
		if(--doneBuffer<=0) for(var i=0;i<100;i++) confettis.push(new Confetti());
	}else{
		doneBuffer = 30;
	}
	confettis.forEach(function(c){ c.update(); });

	ctx.restore();
	pixel.finish();

}

function Confetti(){
	var x = Math.random()*810, y = -40-Math.random()*250;
	var tick = Math.random()*Math.PI*2, tickVel = Math.random()*0.2;
	var yVel = Math.random()+1, xWidth = Math.random()*5+2;
	var color = "hsl("+Math.floor(Math.random()*360)+",80%,75%)";
	this.update = function(){
		y += yVel;
		tick += tickVel;
		if(y>250) y -= 340;
		ctx.save();
		ctx.translate(x-Math.sin(tick)*xWidth,y);
		ctx.rotate(Math.sin(tick)*0.2);
		ctx.fillStyle = color;
		ctx.fillRect(-10,-5,20,10);
		ctx.restore();
	};
}

function isDone(){
	return !IS_PICKING_UP && draggables.every(function(d){ return d.x>=325 && d.x<=475; });
}

var oldReset = window.reset;
window.reset = function(){
	confettis = [];
	oldReset();
};
