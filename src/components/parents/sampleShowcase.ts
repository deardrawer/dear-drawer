// PARENTS(혼주용) 샘플 페이지(/sample/parents) 내용 — 로컬 홍보용 청첩장(5e66b1a5)을 그대로 옮김 (2026-12-20)
//   사진은 public/samples/parents/showcase/*.jpg (실서비스는 jpg · png 만 정적 서빙)
//   에디터 미리보기 빈칸 채우기는 계속 sampleContent.ts 의 PARENTS_SAMPLE 을 씀
import type { ParentsInvitationContent } from './types'

export const PARENTS_SHOWCASE = {
  "sender": {
    "side": "bride",
    "fatherName": "윤한수",
    "motherName": "김혜정",
    "signature": ""
  },
  "groom": {
    "lastName": "한",
    "firstName": "지훈",
    "fatherName": "한영수",
    "motherName": "김미경",
    "fatherDeceased": false,
    "motherDeceased": false
  },
  "bride": {
    "lastName": "윤",
    "firstName": "서연",
    "fatherName": "윤한수",
    "motherName": "김혜정",
    "fatherDeceased": false,
    "motherDeceased": false
  },
  "deceasedDisplayStyle": "flower",
  "wedding": {
    "date": "2027-01-09",
    "time": "12:00",
    "timeDisplay": "오후 12시",
    "showDate": true,
    "showVenue": true,
    "venue": {
      "name": "더채플앳청담",
      "hall": "5층 루체홀",
      "address": "서울특별시 강남구 청담동 123-45"
    },
    "directions": {
      "bus": {
        "enabled": true,
        "lines": "143, 240, 463번",
        "stop": "청담사거리 하차 후 도보 5분"
      },
      "subway": {
        "enabled": true,
        "line": "7호선",
        "station": "청담역",
        "exit": "9번 출구",
        "walk": "도보 8분"
      },
      "expressBus": {
        "enabled": false,
        "route": "",
        "stop": "",
        "note": ""
      },
      "train": {
        "enabled": false,
        "line": "",
        "station": "",
        "note": ""
      },
      "parking": {
        "enabled": true,
        "capacity": "건물 내 지하주차장 이용 가능",
        "free": "3시간 무료 (이후 30분당 1,000원)",
        "note": "주차 공간이 협소하오니 가급적 대중교통을 이용해 주세요"
      },
      "shuttle": {
        "enabled": false,
        "location": "",
        "departureTime": "",
        "returnTime": "",
        "note": ""
      },
      "extraInfoEnabled": false,
      "extraInfoText": ""
    }
  },
  "envelope": {
    "message": [
      "늘 저희 가족을 아껴 주시고",
      "챙겨 주셔서 감사합니다.",
      "",
      "저희 딸 서연이가 좋은 사람을 만나",
      "결혼하게 되었습니다.",
      "",
      "기쁜 날 함께하시어",
      "두 사람의 앞날을 축복해 주세요."
    ],
    "defaultGreeting": "소중한 분께",
    "headline": "",
    "backgroundImage": "/samples/parents/showcase/01.jpg",
    "backgroundImageSettings": {
      "scale": 1,
      "positionX": 0,
      "positionY": 0
    }
  },
  "greeting": "우리의 결혼사진 옆에\n서연이의 첫 사진을 놓던 날이 아직도 선명합니다.\n\n아빠 품에서 세상 모르고 잠들고,\n엄마의 면사포를 쓰고 신부 흉내를 내던\n어린 서연이가 이제 정말 신부가 됩니다.\n\n서연이가 자라는 동안 \n우리도 부모로서 함께 자랐고,\n함께한 모든 계절은 \n우리 인생에서 가장 눈부신 날들이었습니다.\n\n우리에게 행복을 가르쳐 준 딸이\n이제 사랑하는 사람과 \n새로운 가정을 이룹니다.\n\n두 사람의 앞날에 \n사랑과 웃음이 가득하기를 바라며,\n그 첫걸음에 소중한 분들을 초대합니다.",
  "timelineEnabled": true,
  "timeline": [
    {
      "year": "1994",
      "description": "윤한수와 김혜정, 부부가 되던 날",
      "imageUrl": "/samples/parents/showcase/02.jpg",
      "image": {
        "url": "/samples/parents/showcase/02.jpg",
        "cropX": 0.05555555555555558,
        "cropY": 0,
        "cropWidth": 0.8888888888888888,
        "cropHeight": 1
      }
    },
    {
      "year": "1996",
      "description": "세상을 다 가진 것 같았던 서연이의 탄생",
      "imageUrl": "/samples/parents/showcase/03.jpg",
      "image": {
        "url": "/samples/parents/showcase/03.jpg",
        "cropX": 0.05555555555555558,
        "cropY": 0,
        "cropWidth": 0.8888888888888888,
        "cropHeight": 1
      }
    },
    {
      "year": "1997",
      "description": "건강하게 자라 준 것만으로도 고마웠던 첫돌",
      "imageUrl": "/samples/parents/showcase/04.jpg",
      "image": {
        "url": "/samples/parents/showcase/04.jpg",
        "cropX": 0.05555555555555558,
        "cropY": 0,
        "cropWidth": 0.8888888888888888,
        "cropHeight": 1
      }
    },
    {
      "year": "1999",
      "description": "잠든 모습마저 아빠를 쏙 빼닮았던 우리 딸",
      "imageUrl": "/samples/parents/showcase/05.jpg",
      "image": {
        "url": "/samples/parents/showcase/05.jpg",
        "cropX": 0,
        "cropY": 0.026109660574412497,
        "cropWidth": 1,
        "cropHeight": 0.947780678851175
      }
    },
    {
      "year": "2001",
      "description": "엄마의 면사포를 쓰고 신부가 되기를 꿈꾸던 시절",
      "imageUrl": "/samples/parents/showcase/06.jpg",
      "image": {
        "url": "/samples/parents/showcase/06.jpg",
        "cropX": 0.05555555555555558,
        "cropY": 0,
        "cropWidth": 0.8888888888888888,
        "cropHeight": 1
      }
    },
    {
      "year": "",
      "description": "함께라서 행복했던 우리 가족의 모든 순간들",
      "imageUrl": "/samples/parents/showcase/07.jpg",
      "image": {
        "url": "/samples/parents/showcase/07.jpg",
        "cropX": 0,
        "cropY": 0.026109660574412497,
        "cropWidth": 1,
        "cropHeight": 0.947780678851175
      }
    }
  ],
  "mainImage": {
    "url": "/samples/parents/showcase/08.jpg",
    "cropX": 0,
    "cropY": 0,
    "cropWidth": 1,
    "cropHeight": 0.8888888888888888
  },
  "gallery": {
    "images": [
      {
        "url": "/samples/parents/showcase/09.jpg",
        "cropX": 0.04166666666666667,
        "cropY": 0.12343749999999992,
        "cropWidth": 0.8765625000000001,
        "cropHeight": 0.8765625000000001
      },
      {
        "url": "/samples/parents/showcase/10.jpg",
        "cropX": 0.03333333333333334,
        "cropY": 0.04374999999999999,
        "cropWidth": 0.8880208333333334,
        "cropHeight": 0.8880208333333334
      },
      {
        "url": "/samples/parents/showcase/11.jpg",
        "cropX": 0,
        "cropY": 0.20277777777777778,
        "cropWidth": 1,
        "cropHeight": 0.7503987240829346
      },
      {
        "url": "/samples/parents/showcase/12.jpg",
        "cropX": 0.14391711229946527,
        "cropY": 0.1614397067432368,
        "cropWidth": 0.6796200074505228,
        "cropHeight": 0.7251865414735963
      }
    ],
    "zoomEnabled": false
  },
  "weddingInfo": {
    "enabled": true,
    "flowerGift": {
      "enabled": true,
      "content": "예식 후 하객분들께 감사의 마음을 전하기 위해\n계절의 꽃으로 만든 작은 꽃다발을 준비했습니다.\n소중한 발걸음에 대한 감사의 선물로 받아주세요."
    },
    "wreath": {
      "enabled": true,
      "content": "축하의 마음만으로도 충분히 감사하여\n화환은 정중히 사양하고자 합니다.\n따뜻한 마음으로 축복해주시면 감사하겠습니다."
    },
    "flowerChild": {
      "enabled": false,
      "content": "예식 중 사랑스러운 화동 입장이 예정되어 있습니다.\n아이들의 소중한 순간도 함께 따뜻하게 지켜봐 주세요."
    },
    "reception": {
      "enabled": false,
      "content": "피로연 자리를 마련하였습니다.\n\n참석하시어 두 사람의 앞날을\n따뜻한 축복으로 함께해 주시면\n감사하겠습니다.",
      "venue": "",
      "datetime": ""
    },
    "photoBooth": {
      "enabled": false,
      "content": "소중한 하루를 오래 기억할 수 있도록\n포토부스가 준비되어 있습니다.\n즐거운 추억을 사진으로 남겨주세요."
    },
    "shuttle": {
      "enabled": false,
      "departureDate": "",
      "departureTime": "",
      "departureLocation": "",
      "returnTime": "",
      "vehicleNumber": "",
      "notes": [
        "원활한 출발을 위해 출발 10분 전까지 도착 부탁드립니다."
      ]
    },
    "itemOrder": [
      "flowerGift",
      "wreath",
      "flowerChild",
      "reception",
      "photoBooth",
      "shuttle"
    ],
    "customItems": []
  },
  "accounts": {
    "enabled": true,
    "list": [
      {
        "name": "윤서연",
        "bank": "국민은행",
        "accountNumber": "123-45-6789012"
      },
      {
        "name": "윤한수",
        "bank": "신한은행",
        "accountNumber": "110-456-789012"
      },
      {
        "name": "김혜정",
        "bank": "토스뱅크",
        "accountNumber": "1000-1234-5678"
      }
    ]
  },
  "bgm": {
    "enabled": true,
    "url": "/samples/parents/wedding-bgm.mp3",
    "autoplay": true
  },
  "ddayPopup": {
    "enabled": false,
    "pages": []
  },
  "colorTheme": "burgundy",
  "fontStyle": "elegant",
  "sectionBaseColor": "#FAFAF9",
  "mainPhotoShape": "bleed",
  "coupleHeadline": "",
  "coupleConnector": "and",
  "coupleShowLastName": false,
  "timelineStyle": "frame",
  "timelineRibbon": true,
  "timelineCaption": "소중히 간직해 온",
  "timelineTitle": "우리 가족의 작은 앨범",
  "defaultFontSize": "normal",
  "greetingTitle": "소중한 분들을 초대합니다."
} as unknown as ParentsInvitationContent
