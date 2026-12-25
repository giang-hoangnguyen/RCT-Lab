// Lời thoại. Chữ vẽ riêng ở độ phân giải thật nên không bị chia ô như hình.
var textStrings = {

	// Màn mở đầu
	title: "NHÌN GÌ,\nTHÀNH NẤY",
	original: "We Become What We Behold",
	play: "CHƠI",
	loading: "đang tải... ",
	playingTime: "chơi khoảng 5 phút",
	warning: "Cảnh báo: chương trình này có cảnh\nkhinh người, thô lỗ và giết người hàng loạt.\nHãy cân nhắc trước khi xem.",
	quote: "“Ta tạo ra công cụ, rồi công cụ tạo ra ta.”",
	quoteBy: "Marshall McLuhan",
	misattributed: "(thật ra ông chưa từng nói câu này)",
	aim: "NGẮM RỒI BẤM MÁY",

	// Hồi 1
	niceHat: "Ồ, MŨ ĐẸP GHÊ",
	outtaHere: "ừ, đi chỗ khác giùm cái",
	getARoom: "EO ÔI, VỀ NHÀ MÀ ÔM NHAU",
	notCoolAnymore: "thôi, mũ hết mốt rồi",
	tvOnTv: "TIVI... TRÊN TIVI!",
	cricky: "BÉ DẾ MÈN <3",
	tooManyCrickets: "ờ, hơi nhiều dế rồi đấy",
	normalPeep: "một người bình thường",
	normalPeeps: "mấy người bình thường",
	wowNothing: "OAAA, CHẲNG CÓ GÌ!",

	// Hồi 2
	crazySquareAttacks: "VUÔNG ĐIÊN TẤN CÔNG",
	justMissed: "ôiii, trượt mất rồi",
	somethingInteresting: "(phải chụp lúc họ làm gì hay ho cơ...)",
	whoIsScreaming: "(phải chụp cả người đang gào vào họ)",
	circleFearsSquares: "TRÒN SỢ VUÔNG",
	whoScaresThem: "(phải chụp cả người làm họ sợ nữa)",
	squaresSnubCircles: "VUÔNG KHINH TRÒN",
	everyoneHates: "AI CŨNG GHÉT NHAU!!1!",
	almostEveryoneHates: "GẦN NHƯ AI CŨNG GHÉT NHAU...",
	squaresHateCircles: "VUÔNG GHÉT TRÒN",
	circlesHateSquares: "TRÒN GHÉT VUÔNG",
	areTheyYelling: "(phải chụp lúc họ đang quát cơ)",
	nerdsNow: "mấy người này đang làm gì thế",
	schockedPeep: "sao người này choáng váng vậy?",

	// Hồi 3
	ellipsis: ". . .",
	coolNoMore: "mũ hết mốt rồi, chưa nghe à?",
	beScared: "HÃY SỢ ĐI. HÃY GIẬN ĐI.",
	manifesto: [
		"ai bật tivi để xem người ta hòa thuận?",
		"hòa bình thì chán. bạo lực mới dễ lan.",
		"mà chuyện nào cũng cần xung đột, nên là...",
		"KHÁN GIẢ THÍCH GÌ, CHO XEM NẤY."
	],

	// Màn kết
	createdBy: "Tác giả chính",
	author: "Nicky Case",
	lastButNotLeast: "và cuối cùng,",
	thankYou: "cảm ơn BẠN đã chơi!",
	replay: "chơi lại từ đầu",
	back: "về mục Trò chơi"

};

function MakeText(string, size, x, y, options){
	options = options || {};
	var text = new PIXI.Text(string, {
		fontFamily: "PatrickHand", fontSize: size, fill: options.fill || "#FFFFFF", align: "center",
		lineHeight: Math.round(size*(options.leading || 1.3)), padding: Math.ceil(size/3),
		stroke: options.stroke || "#000000", strokeThickness: options.strokeThickness || 0
	});
	text.anchor.x = options.left ? 0 : 0.5;
	text.anchor.y = 0.5;
	text.x = x;
	text.y = y;
	text.containsPoint = function(){ return false; }; // chữ không chặn chuột của nút bên dưới
	text.CRISP = true;
	text.renderable = false; // Game.animate vẽ sau cùng, đè lên hình đã chia ô
	return text;
}
