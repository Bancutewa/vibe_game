'use strict';
/* Stage data in 480 × 270 logical coordinates. Ledges: [left, surfaceY, width].
   Optional foe y is the top of its collision box. Hazard x is its left edge. */
window.Campaign=[
 {name:'Cổng Tro',subtitle:'Tro phủ kín lối vào',theme:'gate',hint:'J chém gần · F bắn chưởng từ xa.',ledges:[[98,183,68],[228,169,66],[345,188,75]],foes:[[186,'guard'],[336,'guard']],hazards:[]},
 {name:'Hầm Áp Suất',subtitle:'Vách đá ngân như nồi hơi',theme:'steam',hint:'Đợi van xả hết hơi rồi lướt qua.',ledges:[[98,182,84],[220,182,69],[311,159,68]],foes:[[202,'guard'],[340,'moth',111],[396,'guard']],hazards:[{kind:'vent',x:139,w:23,period:2.9,offset:.26},{kind:'vent',x:272,w:26,period:2.9,offset:1.5}]},
 {name:'Mỏ Lam Thạch',subtitle:'Ánh lam bên dưới lòng đất',theme:'crystal',hint:'Bắn chưởng theo tầng để hạ xạ thủ.',ledges:[[82,183,74],[188,159,80],[301,146,86],[391,183,40]],foes:[[132,'moth',116],[218,'sniper',135],[339,'sniper',122],[399,'guard']],hazards:[]},
 {name:'Xưởng Xích',subtitle:'Kẻ Canh Xích',theme:'chains',hint:'Né cú vung của Kẻ Canh Xích, rồi phản công.',ledges:[[94,179,65],[174,158,71],[329,185,70]],foes:[[253,'brute'],[366,'shield']],hazards:[{kind:'saw',x:123,y:209,w:16,period:3.4,offset:.24,travel:58}]},
 {name:'Tháp Lôi',subtitle:'Dòng điện chạy qua từng nhịp',theme:'storm',hint:'Bám bục đá khi dây dẫn phát sáng.',ledges:[[88,178,61],[166,181,99],[281,153,67],[356,180,71]],foes:[[119,'sniper',154],[294,'moth',116],[380,'shield'],[409,'guard']],hazards:[{kind:'coil',x:108,w:28,period:3.15,offset:.1},{kind:'coil',x:226,w:24,period:3.15,offset:1.15},{kind:'coil',x:320,w:27,period:3.15,offset:2.2}]},
 {name:'Cầu Dung Nham',subtitle:'Bờ bên kia chỉ còn một nhịp nhảy',theme:'lava',hint:'Nhảy qua các dải dung nham. Bổ xuống khi ở trên địch.',ledges:[[103,188,83],[198,166,89],[319,184,73]],foes:[[113,'shield'],[234,'moth',113],[340,'sniper',160],[406,'guard']],hazards:[{kind:'lava',x:136,w:34},{kind:'lava',x:245,w:40},{kind:'lava',x:359,w:36}]},
 {name:'Đấu Trường Xỉ',subtitle:'Vệ Sĩ Xỉ Thép',theme:'arena',hint:'Tách đội hình. Dùng chưởng và chiêu diện rộng khi địch tụ lại.',ledges:[[88,175,83],[191,160,68],[306,172,87]],foes:[[191,'shield'],[259,'brute'],[345,'sniper',148],[400,'guard']],hazards:[{kind:'vent',x:178,w:23,period:3.4,offset:1.45},{kind:'saw',x:322,y:212,w:15,period:3.15,offset:.2,travel:43}]},
 {name:'Tim Lò',subtitle:'Cai Lò giữ cửa thoát cuối cùng',theme:'heart',hint:'Để ý tín hiệu trước đòn. Lướt qua luồng lửa rồi bắn trả.',ledges:[[97,180,70],[190,153,79],[319,180,69]],foes:[[326,'boss']],hazards:[]}
];
