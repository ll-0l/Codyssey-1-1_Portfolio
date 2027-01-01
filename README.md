# Shin Euiryeong

손으로 만들던 때부터 AI로 만드는 지금까지의 이야기를 스크롤로 따라가는 개인 포트폴리오입니다. 이름 "의령"의 ㅇ이 장면마다 다른 물건이 되면서 소개, 역량, 작품, 연락으로 이어집니다.

코디세이 미션 "나를 소개하는 웹페이지 처음부터 만들기"의 결과물입니다.

- 배포 주소: https://ll-0l.github.io/Codyssey-1-1_Portfolio/

## 화면

| 데스크톱 | 모바일 | 다크 모드 |
|---|---|---|
| ![데스크톱 첫 화면](images/readme/desktop.jpg) | ![모바일 첫 화면](images/readme/mobile.jpg) | ![다크 모드 첫 화면](images/readme/dark.jpg) |

## 사용 기술

- HTML5: 시맨틱 태그, 폼
- CSS3: 변수, Flexbox, Grid, 미디어 쿼리(768px, 1024px), 전환 효과
- JavaScript(ES6+): DOM, fetch와 async/await, Intersection Observer, WebGL 2, Web Audio, MediaRecorder
- GitHub REST API
- Blender: 장면의 3D 그림을 미리 렌더링

React, Vue, jQuery, Bootstrap, Tailwind, Three.js 같은 외부 라이브러리는 쓰지 않았습니다.

## 주요 기능

| 기능 | 이벤트 | 상태 | 화면 |
|---|---|---|---|
| 로딩 화면 | 첫 화면의 파일을 받음, 준비가 끝남 | 받은 만큼(0~1) | 녹은 유리가 받은 만큼 차오르고, 다 식으면 첫 화면으로 이어짐 |
| 낮과 밤 | 토글을 누름 | 테마 (localStorage에 저장) | CSS 변수가 바뀌며 전체 색과 그림이 바뀜 |
| 메뉴 | 메뉴 버튼을 누름 | 열림, 닫힘 | 사이드 메뉴가 펼쳐짐 |
| GitHub 저장소 | 목록 가까이 스크롤, 다시 시도 | `loading`, `success`, `error`, `empty` | 상태마다 다른 화면 |
| 언어로 거르기 | 언어 버튼을 누름 | 고른 언어 | 맞는 저장소만 다시 그림 |
| 작품 넘기기 | 스크롤, 돋보기 테의 점을 끌거나 누름, List 버튼을 누름, 종류를 고름 | 지금 작품의 차례, 필름으로 보는지 목록으로 보는지 | 렌즈 속 작품과 이름, 불 켜진 점이 바뀌거나 필름이 목록으로 펼쳐짐 |
| 문의 폼 | 입력, 제출 | 칸마다의 오류, 보낸 결과 | 칸 아래 안내, 성공 메시지 |
| 소리를 켤지 묻기 | 첫 화면이 섬, YES나 NO를 누름, 스크롤하거나 Esc를 누름 | 물었는지, 대답(localStorage에 저장) | 위쪽 소리 단추가 앞으로 나와 "소리를 켤까요?"를 묻고, YES면 배경음악과 함께, NO면 조용히 제자리로 돌아감. 대답하지 않고 내려가도 됨 |
| 소리 | 화면을 처음 누름, 소리 단추를 누름, 카세트 노래를 고름, 플레이어의 재생과 정지를 누름 | 켜짐과 꺼짐(localStorage에 저장), 고른 노래 | 음악이 서서히 나오거나 멎고 단추 모양이 바뀜 |
| 만지는 장면의 완성 | 2~8번을 만져 완성함, 첫 화면으로 돌아옴 | 완성됐는지(`data-made`) | 문장이 뜨며 그 장면의 빛으로 한 번 은은하게 환해짐. 다른 장면에 다녀와도 완성된 그림과 문장 그대로, 첫 화면에 다시 서면 모두 만지기 전으로 |
| 만지는 소리 | 유리, 흙, 컵, 키보드 같은 장면의 물건을 만짐, 역량의 그림자가 다음으로 넘어감 | 손과 그림이 움직이는 빠르기, 그림이 펼쳐진 만큼, 장면이 완성됐는지, 지금 역량 | 빠르게 움직일수록 크게 나고, 그림이 멈추면 함께 잦아듦. 완성되면 완성되는 소리가 한 번, 역량이 바뀔 때마다 유리잔 소리가 한 번 남 |
| 움직임 | "움직임 켜기"를 누름(기기에서 애니메이션 줄이기를 켠 경우에만 첫 화면에 보임) | 켜짐과 꺼짐(localStorage에 저장) | 장면마다 멈춘 그림 한 장이던 사이트가 움직이는 사이트로 다시 열림 |

모든 기능이 **이벤트 → 상태 → 렌더링** 순서로 움직입니다. 공통으로 쓰는 상태 저장소는 `js/features/core.js`의 `Site.createStore`입니다.

## 스크롤 기준값

| 기능 | 값 | 정한 곳 |
|---|---|---|
| 맨 위로 가는 Home 버튼이 나타나는 스크롤 위치 | 300px | `js/features/core.js`의 `Site.limits.topButton` |
| 내비게이션 배경이 바뀌는 스크롤 위치 | 60px | `Site.limits.navStuck` |
| 스크롤 애니메이션의 Intersection Observer threshold | 0.2 | `Site.limits.reveal` |

화면보다 긴 요소는 20%가 한 번에 보일 수 없어서, 화면의 절반을 채우면 나타나게 했습니다. 그래서 관찰하는 threshold는 `[0, 0.05, 0.1, 0.2]`입니다.

## 폴더

```
index.html
css/        style.css(변수와 공통 규칙), scenes/(장면), features/(기능)
js/         core/(장면을 잇는 틀), scenes/(장면), features/(기능), sound/(만지는 소리)
ui/         공용 버튼, 아이콘, 낮밤 토글
images/     그림
fonts/      글꼴과 사용 조건
data/       works.json (작품 정보)
audio/      배경음악, 카세트 노래, touch/(만지는 소리의 녹음과 사용 조건)
```

작품을 더할 때는 `data/works.json`에 한 묶음을 적고 그림을 넣습니다.

## 실행

VS Code에서 폴더를 열고 Live Server로 `index.html`을 엽니다. `data/works.json`을 `fetch`로 읽기 때문에 파일을 두 번 눌러 여는 방식으로는 작품이 나오지 않습니다.

GitHub API는 로그인 없이 부르며 IP 주소 하나에 한 시간 60번까지입니다. 한도를 넘으면 오류 화면과 다시 시도 버튼이 나옵니다.

## 음악과 소리

### 음악

배경음악 한 곡과 마지막 장면의 카세트 노래 네 곡은 Claude가 만들었습니다.

- 가락, 화음, 박자를 Python 코드로 적어 새로 지었습니다. 음악 생성 AI, 기존 곡, 샘플은 쓰지 않았습니다.
- 악기 소리는 무료 음원 FluidR3 GM(MIT 라이선스)을 FluidSynth로 연주했고, 북과 깔리는 화음은 코드로 합성했습니다. 마지막에 ffmpeg로 mp3로 바꿨습니다.
- 재생은 순수 JavaScript(Web Audio)입니다. 브라우저는 방문자가 한 번 누르기 전까지 소리를 막으므로, 첫 화면에서 "소리를 켤까요?"를 묻고 YES를 누르는 순간 배경음악이 시작됩니다. 대답하지 않고 내려가면 그 뒤에 화면을 처음 누를 때 시작됩니다(누르기 전의 소리도 허락하는 브라우저에서는 첫 화면부터). 한 바퀴의 끝에 곡의 처음을 겹쳐 끊기지 않게 이어 가고, 위쪽 소리 단추로 끕니다. 끄면 다음에 와도 꺼진 채입니다.

### 만지는 소리

장면의 물건을 만질 때와 역량이 바뀔 때 나는 소리는 자유롭게 쓸 수 있는 녹음을 골라 다듬은 것입니다. 전선을 꽂고 전구가 켜지는 소리는 녹음 없이 코드로 만들었습니다. 소리의 크기는 배경음악과 함께 재서, 가장 큰 순간이 배경음악보다 8dB쯤만 크게 맞췄습니다.

| 소리 | 출처 | 사용 조건 |
|---|---|---|
| 키보드 | [Mechvibes](https://github.com/hainguyents13/mechvibes)의 Topre Purple Hybrid PBT, Hải Nguyễn | MIT |
| 하프 | [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments)의 harp. 길이를 자르고, 높이를 온음 안에서 맞추고, 끝이 자연스럽게 사라지게 다듬어 다시 저장함 | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| 아이 웃음 | morgantj, [Four Years Old child laughing](https://commons.wikimedia.org/wiki/File:Four_Years_Old_child_laughing.ogg)(Wikimedia Commons, 원래 Freesound). 1.5초를 잘라 낮은 잡음을 걷고 앞뒤를 부드럽게 함 | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| 유리, 흙, 지하철, 스위치, 딸깍 소리의 일부 | [BigSoundBank](https://bigsoundbank.com/)와 [Freesound](https://freesound.org/)의 CC0 녹음을 earshot(Leon Lin)이 다시 옮긴 파일에서 잘라 섞음. 녹음마다의 이름은 아래 파일에 있음 | CC0 1.0, 옮긴 파일은 MIT |
| 나머지 녹음 | [Kenney](https://kenney.nl/)를 비롯해 저작권을 내려놓은 녹음 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

사용 조건의 원문은 `audio/touch/LICENSES.txt`에 있습니다. 배경음악과 녹음은 페이지가 다 열린 뒤에 미리 받아 두고, 소리를 꺼 둔 방문자는 켤 때까지 받지 않습니다.

## 만든 사람

기획과 디자인은 신의령이 했고, 코드 작성에는 Claude Code를 함께 썼습니다. 음악은 위에 적은 대로 Claude가 만들었습니다.
