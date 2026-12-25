(function(exports){

	// Con trỏ tính theo px của trang, SHIFT_Y bù khi bảng chơi bị đẩy xuống
	var Mouse = {x:0, y:0, pressed:false, isOverDraggable:false};
	exports.Mouse = Mouse;
	var canvas = document.getElementById("canvas");

	function move(event){
		var p = event.changedTouches ? event.changedTouches[0] : event;
		Mouse.x = p.clientX;
		Mouse.y = p.clientY - (window.SHIFT_Y || 0);
		canvas.style.cursor = Mouse.isOverDraggable ? (Mouse.pressed ? "grabbing" : "grab") : "";
	}
	function on(names, pressed){
		names.forEach(function(name){
			// thả tay ngoài canvas vẫn phải nhận được
			(pressed===false ? window : canvas).addEventListener(name, function(event){
				if(pressed!==undefined) Mouse.pressed = pressed;
				move(event);
				if(pressed!==false) event.preventDefault();
			}, {passive:false});
		});
	}
	on(["mousedown","touchstart"], true);
	on(["mousemove","touchmove"]);
	on(["mouseup","touchend","touchcancel"], false);

})(window);
