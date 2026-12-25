Game.addToManifest({
	credits0001: "sprites/credits/credits0001.png"
});

function Scene_Credits(){

	var self = this;
	Scene.call(self);

	var cx = Game.width/2, cy = Game.height/2;
	var cont = new PIXI.Container();
	Game.stage.addChild(cont);

	var made = new PIXI.Container();
	made.addChild(MakeSprite("credits0001"));
	made.addChild(MakeText(textStrings.createdBy, 38, cx-240, cy-41, {left:true}));
	made.addChild(MakeText(textStrings.author, 82, cx-240, cy+25, {left:true}));
	var last = MakeText(textStrings.lastButNotLeast, 36, cx, cy-45);
	var thanks = MakeText(textStrings.thankYou, 62, cx, cy+20);
	made.alpha = last.alpha = thanks.alpha = 0;
	[made,last,thanks].forEach(function(o){ cont.addChild(o); });

	Tween_get(made).wait(_s(BEAT*4))
	.to({alpha:1}, _s(BEAT), Ease.quadInOut).wait(_s(BEAT*3)).to({alpha:0}, _s(BEAT), Ease.quadInOut)
	.call(function(){
		Tween_get(last).to({alpha:1}, _s(BEAT), Ease.quadInOut);
		Tween_get(thanks).wait(_s(BEAT*2)).to({alpha:1}, _s(BEAT), Ease.quadInOut).wait(_s(BEAT*3))
		.call(function(){

			// Tối dần, tiếng đêm lên
			Tween_get(cont).wait(_s(BEAT)).to({alpha:0}, _s(BEAT), Ease.quadInOut).call(function(){
				Game.sceneManager.gotoScene("Post_Credits");
			});
			var ambience = Game.sounds.bg_nighttime;
			ambience.loop(true);
			ambience.volume(0);
			ambience.play();
			ambience.fade(0, 1, 2000);

		});
	});

}
