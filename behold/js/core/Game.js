/**************************************

GAME CLASS SINGLETON:
Handles the DOM, load, init, update & render loops

**************************************/

(function(exports){

// Singleton
var Game = {};
exports.Game = Game;

// PROPERTIES
Game.width = 960;
Game.height = 540;
Game.CELL = 3; // cạnh một ô vuông, theo px của khung 960x540

// INIT
Game.init = function(HACK){

	// Set up PIXI
	var stage = document.querySelector("#stage");
	Game.renderer = new PIXI.WebGLRenderer(Game.width, Game.height, {
		resolution: stage.clientWidth/Game.width*(window.devicePixelRatio || 1)
	});
	stage.insertBefore(Game.renderer.view, stage.firstChild);

	// Hình vẽ lớn rồi thu nhỏ một nửa hai lần nên mỗi ô là trung bình của 16 điểm: ra ô vuông mà mép vẫn êm
	Game.steps = [4, 2, 1].map(function(n){
		var texture = PIXI.RenderTexture.create(Game.width, Game.height,
			n==1 ? PIXI.SCALE_MODES.NEAREST : PIXI.SCALE_MODES.LINEAR, n/Game.CELL);
		return {texture:texture, sprite:new PIXI.Sprite(texture)};
	});
	Game.stage = new PIXI.Container();
	Game.stage.interactive = true;

	// Scene Manager
	Game.scene = null;
	Game.sceneManager = new SceneManager();

	if(HACK){
		// NOT preloader - jump direct to a scene
		Game.loadAssets(function(){ // well, also get preloader assets...
			Game.loadAssets(function(){
				Game.sceneManager.gotoScene(HACK);
				setInterval(Game.update,1000/60);
				Game.animate();
			}, function(){}, false);
		}, function(){}, true);
	}else{
		// Preloader
		Game.loadAssets(function(){
			Game.sceneManager.gotoScene("Preloader");
			setInterval(Game.update,1000/60);
			Game.animate();
		}, function(){}, true);
	}

};

// UPDATE & ANIMATE

Game.paused = false;

Game.update = function(){
	if(Game.paused) return;
	Tween.tick();
	Game.sceneManager.update();
};

Game.animate = function(){
	requestAnimationFrame(Game.animate);
	if(Game.paused) return;
	var r = Game.renderer, steps = Game.steps;
	r.render(Game.stage, steps[0].texture, true);
	r.render(steps[0].sprite, steps[1].texture, true);
	r.render(steps[1].sprite, steps[2].texture, true);
	r.render(steps[2].sprite);
	Game.eachText(Game.stage, function(text){
		text.renderable = true;
		r.render(text, null, false, undefined, true); // giữ nguyên vị trí đã tính ở bước đầu
		text.renderable = false;
	});
	r._lastObjectRendered = Game.stage; // để chuột vẫn dò trên cảnh thật
};

Game.eachText = function(container, callback){
	if(!container.visible || container.worldAlpha<=0) return;
	if(container.CRISP) callback(container);
	for(var i=0;i<container.children.length;i++) Game.eachText(container.children[i], callback);
};

// Ảnh chụp và tivi trong tivi thì chữ nằm luôn trong hình
Game.snapshot = function(renderTexture, container, matrix){
	var texts = [];
	Game.eachText(container, function(text){ text.renderable = true; texts.push(text); });
	renderTexture.render(container, matrix);
	texts.forEach(function(text){ text.renderable = false; });
};

// GAME PAUSED?
// ON BLUR & PAUSE

var paused = document.getElementById("paused");
window.onblur = function(){
	if(Game.scene && Game.scene.UNPAUSEABLE) return;
	paused.style.display = "flex";
	Game.paused = true;
	Howler.mute(true);
}
paused.onclick = function(){
	paused.style.display = "none";
	Game.paused = false;
	Howler.mute(false);
};

// LOADING, and ADDING TO MANIFEST.
// TO DO: Progress, too

Game.manifest = {};
Game.manifest2 = {}; // FOR PRELOADER
Game.sounds = {};

Game.loadAssets = function(completeCallback, progressCallback, PRELOADER){

	var manifest = PRELOADER ? Game.manifest2 : Game.manifest;

	// ABSOLUTE NUMBER OF ASSETS!
	var _totalAssetsLoaded = 0;
	var _totalAssetsToLoad = 0;
	for(var key in manifest){
		var src = manifest[key];
		if(src.slice(-5)==".json"){
			// Is Sprite. Actually TWO assets.
			_totalAssetsToLoad += 2;
		}else{
			_totalAssetsToLoad += 1;
		}
	}
	var _onAssetLoad = function(){
		_totalAssetsLoaded++;
		progressCallback(_totalAssetsLoaded/_totalAssetsToLoad); // PROGRESS.
	};

	// META: Groups To Load – just images & sounds
	var _groupsToLoad = PRELOADER ? 1 : 2;
	var _onGroupLoaded = function(){
		_groupsToLoad--;
		if(_groupsToLoad==0) completeCallback(); // DONE.
	};

	// Howler
	var _soundsToLoad = 0;
	var _onSoundLoad = function(){
		_soundsToLoad--;
		_onAssetLoad();
		if(_soundsToLoad==0) _onGroupLoaded();
	};

	// PIXI
	var loader = PIXI.loader;
	var resources = PIXI.loader.resources;

	for(var key in manifest){

		var src = manifest[key];

		// Âm thanh: để Howler lo
		if(src.slice(0,7)=="sounds/"){
			var sound = new Howl({ src:[src+".opus", src+".m4a"] });
			_soundsToLoad++;
			sound.once('load', _onSoundLoad);
			Game.sounds[key] = sound;
			continue;
		}

		// Otherwise, is an image. Leave it to PIXI.
	    loader.add(key, src);

	}

	// PIXI
	loader.on('progress',_onAssetLoad);
	loader.once('complete', _onGroupLoaded);
	loader.load();

};

// Add To Manifest
Game.addToManifest = function(keyValues, PRELOADER){
	var manifest = PRELOADER ? Game.manifest2 : Game.manifest;
	for(var key in keyValues){
		manifest[key] = keyValues[key];
	}
};

})(window);
