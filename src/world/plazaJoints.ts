// Measured in the two 1671 × 941 paintings. The plaza is foreshortened, so
// the steps flatten towards the back and the wedges are not equally spaced.
const steps = [
  'M288 548 C374 506 484 487 594 475 S755 460 834 460 C1024 460 1170 474 1287 510 Q1366 534 1406 570',
  'M325 571 Q376 530 479 509 C568 488 706 480 834 480 C1013 480 1146 493 1245 526 Q1324 550 1380 583',
  'M335 588 C398 540 516 511 648 497 Q736 488 834 490 C1022 490 1136 504 1227 534 C1280 552 1342 583 1366 623',
  'M361 608 C416 557 514 534 648 519 Q757 511 832 512 C1034 512 1153 527 1226 560 Q1318 598 1340 637',
  'M381 644 C419 580 526 547 650 531 Q736 521 834 523 C1015 523 1143 543 1211 578 C1274 609 1304 648 1287 711 Q1282 731 1263 751',
  'M405 652 C437 601 521 568 650 553 Q740 542 834 543 C1010 543 1115 562 1199 601 C1260 634 1293 686 1239 752',
];

// The red centre, both edges of the coloured inlay and the outer lip.
// Endpoints of the radial joints were sampled separately in each painting.
const inlay = {
  day: {
    rings: [
      'M604 679 C604 633 714 599 832 599 S1058 633 1058 679 C1058 721 953 753 832 753 S604 720 604 679Z',
      'M548 679 C548 634 683 593 832 593 S1112 635 1112 681 C1112 726 983 761 832 761 S548 727 548 679Z',
      'M469 686 C469 625 623 566 832 566 C1029 566 1190 622 1190 687 C1190 754 1033 807 832 807 S469 753 469 686Z',
      'M442 684 C442 613 619 559 832 559 C1046 559 1220 613 1220 691 C1220 767 1042 826 832 826 S442 764 442 684Z',
    ],
    tiles: [
      [1112,696,1186,705], [1100,711,1172,725], [1078,728,1134,755],
      [1012,738,1098,771], [979,745,1026,791], [926,755,991,797],
      [875,760,894,807], [790,760,772,806], [739,756,678,798],
      [689,747,644,791], [646,738,568,770], [588,729,535,757],
      [562,711,490,724], [550,695,477,705], [551,664,482,661],
      [569,645,505,635], [592,631,550,612], [649,609,610,589],
      [707,603,666,579], [781,595,766,568], [886,595,903,568],
      [953,603,990,579], [1008,609,1046,590], [1066,627,1122,616],
      [1095,646,1163,638], [1111,667,1184,663],
    ],
  },
  night: {
    rings: [
      'M605 681 C605 638 707 606 828 606 S1054 638 1054 683 C1054 725 949 757 829 757 S605 723 605 681Z',
      'M552 684 C552 639 679 600 830 600 S1106 638 1106 685 C1106 729 979 765 830 765 S552 728 552 684Z',
      'M469 689 C469 625 628 574 831 574 C1030 574 1188 625 1188 690 C1188 757 1030 811 831 811 S469 756 469 689Z',
      'M443 691 C443 624 608 565 830 565 C1049 565 1218 621 1218 697 C1218 771 1042 832 832 832 S443 768 443 691Z',
    ],
    tiles: [
      [1104,697,1185,706], [1096,711,1169,730], [1072,730,1134,758],
      [1010,739,1090,778], [974,751,1032,795], [929,759,974,804],
      [876,765,894,810], [792,765,773,811], [736,760,698,805],
      [690,753,640,795], [646,743,572,777], [591,733,531,759],
      [564,715,491,731], [552,697,477,705], [555,669,484,666],
      [572,650,508,641], [596,632,545,619], [650,617,613,597],
      [706,608,668,586], [778,601,763,576], [881,601,897,577],
      [950,609,987,587], [1008,619,1044,599], [1064,637,1118,625],
      [1090,656,1161,648], [1104,673,1182,669],
    ],
  },
};

export function drawPlazaJoints(ctx: CanvasRenderingContext2D, night: boolean) {
  const shadow = night ? '#3b223c' : '#985737';
  const chalk = night ? '#ffda9f' : '#fff7da';
  function seam(d: string | Path2D, weight = 1, lit = true) {
    const line = typeof d === 'string' ? new Path2D(d) : d;
    ctx.save();
    ctx.strokeStyle = shadow;
    ctx.lineWidth = 1.45 * weight;
    ctx.globalAlpha = night ? .62 : .53;
    ctx.stroke(line);
    // Leave a broken sliver of reflected light on the uphill side.
    if (lit) {
      ctx.translate(-.28, -1.24);
      ctx.strokeStyle = chalk;
      ctx.lineWidth = 1.32 * weight;
      ctx.globalAlpha = night ? .59 : .83;
      ctx.setLineDash([47, 2, 21, 1, 8, 4, 73, 1, 25, 3]);
      ctx.stroke(line);
    }
    ctx.restore();
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // The night steps sit a few pixels lower and fan out on the east side.
  const ledges = steps.map((path, index) => {
    const shift = night ? new DOMMatrix([1,.005,0,1,0,[4.6,3.4,4.8,3,2.9,2][index]]) : undefined;
    const line = new Path2D();
    line.addPath(new Path2D(path), shift);
    const lip = index % 2 === 0;
    seam(line, lip ? 1.18 : .92, lip);
    const below = new Path2D();
    below.addPath(new Path2D(path + 'H1450 V941 H240 V420Z'), shift);
    return below;
  });

  // The vertical joints end exactly at the two edges of their riser.
  const blocks = [
    [370,443,552,687,808,943,1072,1197,1308,1360],
    [411,504,627,760,875,1016,1146,1244,1321],
    [469,547,662,779,908,1040,1155,1248,1281],
  ];
  blocks.forEach((xs, row) => {
    ctx.save();
    const face = new Path2D(ledges[row*2]);
    face.addPath(ledges[row*2+1]);
    ctx.clip(face,'evenodd');
    seam(xs.map(x => `M${x} 440 v225`).join(''),.75,false);
    ctx.restore();
  });

  ctx.save();
  // Part of the hedge behind the stools is painted directly on the paving.
  ctx.clip(new Path2D('M300 420 H1400 V930 H300 V752 H464 L474 733 Q494 692 455 643 Q416 576 300 570Z'));
  const { rings, tiles } = inlay[night ? 'night' : 'day'];
  for (const path of rings) seam(path);
  ctx.clip(new Path2D(rings[1] + rings[2]), 'evenodd');
  for (const [x,y,u,v] of tiles) {
    // Extend into the clip to meet the curves cleanly at either end.
    const dx = (u-x)*.2, dy = (v-y)*.2;
    seam(`M${x-dx} ${y-dy} Q${(x+u)/2+.45} ${(y+v)/2-.4} ${u+dx} ${v+dy}`,.85,false);
  }
  ctx.restore();

  // Approach: wide slabs, a narrow threshold, then the two shallow steps.
  ctx.save();
  if (night) ctx.translate(0,8);
  seam('M650 854 Q826 871 1021 854 M650 865 Q826 883 1021 865',.97);
  seam('M607 879 Q827 897 1035 880 M572 887 Q835 919 1099 886',1.02);
  seam('M545 906 Q835 948 1112 908',.81);
  if (night) {
    seam('M751 824 l-18 36 M912 824 l16 36 M728 861 l-5 10 M933 861 l5 10 M831 862 v12',.97,false);
    seam('M683 898 l-8 23 M890 902 l8 24 M956 898 l10 24 M600 892 l-17 19 M1080 889 l9 19',.85,false);
  } else {
    seam('M750 824 l-18 35 M916 824 l17 35 M731 859 l-7 12 M934 859 l6 12 M832 863 v10',.97,false);
    seam('M629 894 l-14 22 M707 898 l-9 25 M810 903 l-2 25 M855 903 l2 25 M961 899 l9 24 M1009 892 l15 29',.85,false);
  }
  ctx.restore();
  ctx.restore();
}
