// Canvas nét trên màn hình mật độ cao, tọa độ vẽ vẫn tính theo px của trang.
function Board(canvas){
	var ctx = canvas.getContext("2d");
	return {
		ctx: ctx,
		size: function(w, h){
			var ratio = Math.max(1, window.devicePixelRatio || 1);
			canvas.width = Math.ceil(w*ratio);
			canvas.height = Math.ceil(h*ratio);
			canvas.style.width = w+"px";
			canvas.style.height = h+"px";
			ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
			ctx.imageSmoothingQuality = "high";
		},
		clear: function(){
			ctx.clearRect(0, 0, canvas.width, canvas.height);
		}
	};
}
