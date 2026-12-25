// Vẽ trên lưới ô vuông CELL px rồi để trình duyệt phóng to, chữ và số nằm ngoài canvas nên vẫn nét.
function Pixel(canvas, cell){
	var ctx = canvas.getContext("2d", {willReadFrequently:true});
	canvas.style.imageRendering = "pixelated";
	return {
		ctx: ctx,
		size: function(w, h){
			canvas.width = Math.ceil(w/cell);
			canvas.height = Math.ceil(h/cell);
			canvas.style.width = canvas.width*cell+"px";
			canvas.style.height = canvas.height*cell+"px";
			ctx.setTransform(1/cell, 0, 0, 1/cell, 0, 0);
			ctx.imageSmoothingQuality = "high";
		},
		clear: function(){
			ctx.clearRect(0, 0, canvas.width*cell, canvas.height*cell);
		},
		// Mép chỉ còn bốn mức trong suốt: vẫn ra ô vuông mà không răng cưa
		finish: function(){
			var im = ctx.getImageData(0, 0, canvas.width, canvas.height), d = im.data;
			for(var i=3;i<d.length;i+=4) if(d[i]>0 && d[i]<255) d[i] = Math.round(d[i]/85)*85;
			ctx.putImageData(im, 0, 0);
		}
	};
}
