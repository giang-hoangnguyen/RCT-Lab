function Scene_Post_Post_Credits(){

	var self = this;
	Scene.call(self);

	self.UNPAUSEABLE = true;

	Game.stage.addChild(MakeSprite("blackout"));
	var cont = new PIXI.Container();
	Game.stage.addChild(cont);
	cont.visible = false;
	cont.addChild(MakeText(textStrings.title.replace("\n"," "), 70, Game.width/2, 200));

	var isHovering = false;
	var _addButton = function(x, label, callback){

		var button = new PIXI.Container();
		button.x = x;
		button.y = 325;
		cont.addChild(button);

		var bg = MakeMovieClip("preload_play");
		bg.anchor.x = bg.anchor.y = 0.5;
		bg.scale.x = 0.66;
		bg.scale.y = 0.8;
		bg.gotoAndStop(1);
		button.addChild(bg);
		button.addChild(MakeText(label, 30, 0, -4));

		button.interactive = true;
		button.mouseover = button.touchstart = function(){
			isHovering = true;
			bg.gotoAndStop(2);
		};
		button.mouseout = function(){
			isHovering = false;
			bg.gotoAndStop(1);
		};
		button.mousedown = button.touchend = function(){
			isHovering = false;
			Game.sounds.squeak.play();
			callback();
		};

	};
	_addButton(Game.width/2-145, textStrings.replay, function(){
		_manifestoIndex = -1;
		Game.sceneManager.gotoScene("Quote");
	});
	_addButton(Game.width/2+145, textStrings.back, function(){
		location.href = "../#games";
	});

	var cursor = new Cursor(self);
	cont.addChild(cursor.graphics);

	Tween_get(cont).wait(_s(BEAT*2)).call(function(){
		cont.visible = true;
	});

	self.update = function(){
		cursor.update(isHovering);
	};

}
