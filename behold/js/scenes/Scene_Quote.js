Game.addToManifest({
	blackout: "sprites/quote/quote0001.png",
	bg_park: "sounds/bg_park"
});

function Scene_Quote(){

	var self = this;
	Scene.call(self);

	var cx = Game.width/2, cy = Game.height/2;
	var quote = MakeText(textStrings.quote, 46, cx, cy-30);
	var by = MakeText(textStrings.quoteBy, 34, cx, cy+36);
	var not = MakeText(textStrings.misattributed, 28, cx, cy+84, {fill:"#999999"});
	quote.alpha = by.alpha = not.alpha = 0;

	Game.stage.addChild(MakeSprite("blackout"));
	var all = new PIXI.Container();
	Game.stage.addChild(all);
	all.addChild(quote);
	all.addChild(by);
	all.addChild(not);

	Tween_get(quote).wait(_s(BEAT*1.5)).to({alpha:1}, _s(BEAT), Ease.quadInOut);
	Tween_get(by).wait(_s(BEAT*4.5)).to({alpha:1}, _s(BEAT), Ease.quadInOut);
	Tween_get(not).wait(_s(BEAT*6.5)).to({alpha:1}, _s(BEAT), Ease.quadInOut)
	.call(function(){
		var ambience = Game.sounds.bg_park;
		ambience.loop(true);
		ambience.volume(0);
		ambience.play();
		ambience.fade(0, 1, 2000);
	})
	.wait(_s(BEAT*2))
	.call(function(){
		Tween_get(all).to({alpha:0}, _s(BEAT), Ease.quadInOut).call(function(){
			Game.sceneManager.gotoScene("Game");
		});
	});

}
