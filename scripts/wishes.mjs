// Example orders under the text box, in sets by occasion: [the song it brings, the sentence]. The first six sets bring all 36 songs once.
// The song is not looked up here: the sentence goes through match.js like any other, and work on either file is checked with  node scripts/wishes.mjs
import fs from 'node:fs';
import { asked, wishOnly, choose, madeFor, songFor } from '../web/app/match.js';
export const SETS = {
  '쉬는 밤': [['calm-flute', '폴킴처럼 잔잔한 새벽'], ['lantern-waltz', '조성진처럼 고요한 왈츠'], ['calm-cello', '정명화처럼 벽난로 앞 첼로'], ['last-bus', '눈 오는 밤 바이올린'], ['calm-guitar', '스탠드 켜 둔 밤 기타'], ['calm-harp', '황병기처럼 비 갠 마당']],
  '쓸쓸한 날': [['lonely-piano', '이소라처럼 문 닫은 가게'], ['lonely-violin', '거미처럼 배 떠난 항구 바이올린'], ['lonely-cello', '김동률처럼 못 부친 편지'], ['lonely-guitar', '혁오처럼 첫차 기다리기'], ['lonely-flute', '나얼처럼 텅 빈 눈길'], ['lonely-harp', '배호처럼 멈춘 회전목마']],
  '낮잠': [['dreamy-piano', '빌 에반스처럼 덜 깬 낮잠'], ['dreamy-guitar', '백예린처럼 밤 버스 창가'], ['dreamy-violin', '자우림처럼 바닷속 달빛'], ['dreamy-flute', '리센느처럼 구름 속 풍선'], ['dreamy-cello', '카더가든처럼 빈 극장의 꿈'], ['dreamy-harp', '박지하처럼 세다 만 눈송이']],
  '춤': [['groove-piano', '크러쉬처럼 부엌에서 춤추기'], ['groove-guitar', '넉살처럼 농구장 그루브'], ['groove-violin', '악단광칠처럼 들썩이는 장터'], ['groove-harp', '추다혜차지스처럼 야시장 골목'], ['groove-flute', '따마처럼 카페 보사노바'], ['groove-cello', '창모처럼 젖은 도로 그루브']],
  '소풍': [['after-rain', '루시처럼 비 그친 뒤 자전거'], ['bright-flute', '페퍼톤스처럼 소풍날 아침'], ['bright-cello', '투어스처럼 운동장 달리기'], ['bright-harp', '두번째달처럼 골목 축제'], ['bright-piano', '토요일 아침 시장 피아노'], ['bright-guitar', '데이식스처럼 신나는 기타']],
  '한판 승부': [['thunderbird', '보스전처럼 몰아치는 피아노'], ['fierce-guitar', '시나위처럼 마지막 판'], ['fierce-cello', '장한나처럼 질주하는 첼로'], ['fierce-flute', '이날치처럼 몰아치는 탈춤'], ['fierce-harp', '잠비나이처럼 갈라지는 강'], ['fierce-violin', '쫓기는 지붕 위 바이올린']],
  '비 오는 날': [['lantern-waltz', '성시경처럼 비 오는 카페'], ['lonely-guitar', '김광석처럼 빗속의 이별 기타'], ['groove-guitar', '에픽하이처럼 비 오는 날 힙합'], ['thunderbird', '천둥 치는 밤 피아노'], ['lonely-cello', '백지영처럼 우산 없는 이별 첼로'], ['dreamy-harp', '물속처럼 아득한 하프']],
  '드라이브': [['after-rain', '아이유처럼 봄날 드라이브'], ['bright-guitar', '여름 바다로 달리는 기타'], ['groove-guitar', '빈지노처럼 그루브 있는 밤길'], ['fierce-guitar', '터치드처럼 질주하는 도로'], ['dreamy-guitar', '안개 낀 해안 도로 기타'], ['lonely-piano', '이문세처럼 쓸쓸한 퇴근길 피아노']],
};
if (process.argv[1]?.endsWith('wishes.mjs')) {
  const read = f => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')), { artists } = read('site/data/artists.json');
  const ready = fs.readdirSync(new URL('../web/songs/', import.meta.url)).map(id => ({ id, ...read(`web/songs/${id}/song.json`) })).filter(s => s.case).map(s => ({ ...s, ...s.case })), seen = new Set, all = Object.values(SETS).flat();
  let bad = 0;
  for (const [id, wish] of all) {
    const artist = asked(wish, artists), made = madeFor(artist, ready, wish), c = choose({ wish: wishOnly(wish, artist), words: (artist?.words || []).map(w => w[0]), genres: artist?.in, made }), got = songFor(c.mood.key, c.star.key, ready).id;
    seen.add(got);
    if (got !== id || (wish.includes('처럼') && !artist && !made && !/^(보스전|물속)/.test(wish))) { bad++; console.log('BAD', wish, '|', artist?.name, '|', id, '→', got, JSON.stringify([c.mood, c.star])); }
  }
  console.log(`${all.length} sentences, ${new Set(all.map(w => w[1])).size} different, ${seen.size} songs, bad ${bad}`);
  process.exitCode = bad ? 1 : 0;
}
