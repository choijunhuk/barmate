export interface RoadmapStep {
  order: number
  title: string // 단계명 (예: "모스카토 다스티")
  wine_ids: string[] // 아래 와인 id 목록에서 해당 단계에 맞는 것들
  goal: string // 이 단계에서 느껴볼 것 한 줄
}

export interface Roadmap {
  id: string
  name: string // 예: "달콤한 시작 코스"
  emoji: string
  description: string
  steps: RoadmapStep[] // 4단계
}

export const ROADMAPS: Roadmap[] = [
  {
    id: 'sweet-start',
    name: '달콤한 시작 코스',
    emoji: '🍬',
    description:
      '와인이 처음이라 쓰고 떫은 맛이 걱정된다면 여기서 시작해보세요. 달콤한 향과 맛으로 부담 없이 와인과 친해질 수 있는 코스예요.',
    steps: [
      {
        order: 1,
        title: '모스카토 다스티',
        wine_ids: ['gancia-moscato-dasti', 'martini-moscato-dasti'],
        goal: '알코올 도수가 낮고 상큼달콤한 첫 와인의 매력을 느껴보세요.',
      },
      {
        order: 2,
        title: '리슬링',
        wine_ids: ['wolf-blass-riesling', 'trimbach-riesling'],
        goal: '은은한 단맛과 산뜻한 산미가 어우러지는 균형을 느껴보세요.',
      },
      {
        order: 3,
        title: '비오니에 · 게뷔르츠 대체',
        wine_ids: ['cono-sur-viognier', 'santa-margherita-pinot-grigio'],
        goal: '드라이 화이트로 넘어가며 꽃향기와 과일향의 풍부함을 느껴보세요.',
      },
      {
        order: 4,
        title: '피노누아',
        wine_ids: ['louis-jadot-bourgogne-pinot-noir'],
        goal: '가벼운 레드 와인으로 첫 발을 내딛으며 부드러운 탄닌을 느껴보세요.',
      },
    ],
  },
  {
    id: 'red-conquest',
    name: '레드 정복 코스',
    emoji: '🍷',
    description:
      '레드 와인의 떫은 탄닌이 낯설게 느껴진다면 이 코스로 단계를 밟아보세요. 가벼운 레드부터 시작해 묵직한 프리미엄 레드까지 자연스럽게 익숙해질 수 있어요.',
    steps: [
      {
        order: 1,
        title: '가벼운 레드',
        wine_ids: [
          'frontera-cabernet-sauvignon',
          'gato-negro-cabernet-sauvignon',
          'diablo-dark-red',
          'cono-sur-bicicleta-cabernet-sauvignon',
        ],
        goal: '가볍고 부드러운 탄닌으로 레드 와인에 대한 첫인상을 편안하게 만들어보세요.',
      },
      {
        order: 2,
        title: '미디엄 바디 레드',
        wine_ids: [
          'yellow-tail-shiraz',
          'casillero-del-diablo-cabernet-sauvignon',
          'sangre-de-toro',
          'villa-m-cabernet-sauvignon',
        ],
        goal: '과일 풍미와 탄닌이 조금씩 진해지는 변화를 느껴보세요.',
      },
      {
        order: 3,
        title: '풀 바디 레드',
        wine_ids: [
          'mouton-cadet-rouge',
          'beringer-founders-estate-cabernet-sauvignon',
          'wolf-blass-red-label-cabernet-merlot',
          'robert-mondavi-private-selection-cabernet-sauvignon',
          'ruffino-chianti',
        ],
        goal: '묵직한 바디감과 뚜렷한 탄닌, 오크 향을 본격적으로 즐겨보세요.',
      },
      {
        order: 4,
        title: '프리미엄 레드',
        wine_ids: [
          'campo-viejo-rioja-tempranillo-crianza',
          'penfolds-bin-28-kalimna-shiraz',
          'marques-de-caceres-rioja-reserva',
          'montes-alpha-cabernet-sauvignon',
          '1865-cabernet-sauvignon',
          'chateau-talbot',
        ],
        goal: '숙성된 부케와 깊은 밸런스까지, 레드 와인의 정점을 경험해보세요.',
      },
    ],
  },
  {
    id: 'bubble-master',
    name: '버블 마스터 코스',
    emoji: '🥂',
    description:
      '기포가 톡톡 터지는 스파클링 와인의 세계를 단계별로 탐험해보세요. 저렴한 스파클링부터 시작해 최고급 샴페인까지 만나볼 수 있는 코스예요.',
    steps: [
      {
        order: 1,
        title: '저가 스파클링',
        wine_ids: ['freixenet-cava-brut', 'yellow-tail-bubbles', 'rotari-brut'],
        goal: '부담 없는 가격으로 스파클링 와인 특유의 청량한 기포를 즐겨보세요.',
      },
      {
        order: 2,
        title: '프로세코',
        wine_ids: ['zonin-prosecco', 'mionetto-prosecco'],
        goal: '이탈리아 스파클링 특유의 산뜻한 과일향과 가벼운 기포를 느껴보세요.',
      },
      {
        order: 3,
        title: '카바',
        wine_ids: ['codorniu-cava-clasico-brut', 'chandon-brut'],
        goal: '병 속 발효로 만들어지는 좀 더 섬세하고 복합적인 기포를 비교해보세요.',
      },
      {
        order: 4,
        title: '샴페인',
        wine_ids: [
          'moet-chandon-imperial-brut',
          'veuve-clicquot-brut',
          'dom-perignon',
        ],
        goal: '스파클링 와인의 정점인 샴페인의 섬세함과 깊이를 경험해보세요.',
      },
    ],
  },
  // BarMate: 위스키 로드맵 — wine_ids 필드에 spirit id 사용 (다이어리 spirit_id 기록과 연동)
  {
    id: 'whisky-soft-start',
    name: '위스키 부드러운 시작',
    emoji: '🥃',
    description:
      '위스키가 독하고 어렵게 느껴진다면 이 순서로. 달콤한 버번에서 시작해 스모키한 아일라까지, 단계마다 새로운 세계가 열려요.',
    steps: [
      {
        order: 1,
        title: '버번 — 달콤한 입문',
        wine_ids: ['buffalo-trace', 'makers-mark'],
        goal: '바닐라와 카라멜의 단맛으로 위스키와 친해져보세요. 하이볼부터 시작해도 좋아요.',
      },
      {
        order: 2,
        title: '블렌디드 — 부드러운 균형',
        wine_ids: ['ballantines-finest', 'johnnie-walker-black', 'monkey-shoulder'],
        goal: '여러 원액을 섞어 만든 균형 잡힌 맛. 니트로 마셔보며 향을 찾아보세요.',
      },
      {
        order: 3,
        title: '셰리 캐스크 — 과일의 깊이',
        wine_ids: ['macallan-12-sherry', 'balvenie-12-doublewood', 'glenfiddich-12'],
        goal: '셰리 와인 통에서 숙성된 건포도·견과 풍미. 싱글몰트의 세계가 시작돼요.',
      },
      {
        order: 4,
        title: '라이트 피트 — 스모크 맛보기',
        wine_ids: ['talisker-10', 'johnnie-walker-green'],
        goal: '은은한 훈연 향에 적응하는 단계. 바다 내음과 후추의 알싸함을 느껴보세요.',
      },
      {
        order: 5,
        title: '아일라 — 피트의 정점',
        wine_ids: ['laphroaig-10', 'ardbeg-10'],
        goal: '정로환(?) 소리 듣는 강렬한 피트. 여기까지 오면 당신도 위스키 덕후예요.',
      },
    ],
  },
]
