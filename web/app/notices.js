// What the page says when the artist data is empty, slow, old or missing, and what the visitor can still do.
// See each one: ?state=empty, slow, old, api, error after the address of the first screen, or all of them at /status/.
import { day } from './view.js';
export const SLOW_AFTER = 4000, OLD_AFTER_DAYS = 14, GIVE_UP_AFTER = 20000;
export const notices = {
  empty: { title: '이번 자료에 가수가 없습니다.', text: '적은 말과 단추로 노래를 고릅니다. AI들이 쓴 말은 다음 측정이 나오면 다시 붙습니다.' },
  slow: { text: '가수 자료를 받는 데 시간이 걸리고 있습니다. 노래는 지금도 들을 수 있습니다.' },
  old: (days, week) => ({ title: `AI 답 자료가 ${days}일 전 것입니다.`, text: `새 주 자료를 아직 받지 못해 ${day(week)}에 잰 값으로 보여 드립니다.` }),
  // The Monday job could not read GenRank.com: scripts/fetch-genrank.mjs leaves the reason in data/status.json and the last good week stays up
  api: (code, week) => ({ title: 'GenRank.com에서 새 자료를 받지 못했습니다.', text: `${{ 401: 'API 키가 거절되어', 429: '하루 호출 수를 다 써서', empty: '끝난 측정이 없어' }[code] || (code === 'network' ? 'API가 제때 답하지 않아' : `API가 오류(${code})를 돌려주어`)} ${day(week)} 자료로 보여 드립니다. 노래와 단추는 그대로 쓸 수 있고, 다음 월요일에 다시 받습니다.` }),
  error: { title: '가수 자료를 받지 못했습니다.', text: '노래는 그대로 들을 수 있습니다. AI들이 쓴 말만 빠집니다.', retry: true },       // with a "다시 하기" button
  song: { title: '노래를 받지 못했습니다.', text: '인터넷을 확인하고 다시 눌러 주세요. 적은 내용은 그대로 있습니다.', retry: true },
  notes: { title: '이 노래의 음표를 받지 못했습니다.', text: '듣는 것은 됩니다. 바꾸려면 인터넷을 확인하고 다시 눌러 주세요.', retry: true },
  wait: { text: '노래의 음표를 받고 있습니다. 잠시 뒤 다시 눌러 주세요.' },
  coming: { text: 'AI들이 쓴 말과 노래 목록을 받는 중입니다. 다 받으면 바로 들려 드립니다.' },
  blank: { title: '아직 비어 있습니다.', text: '어떤 노래를 원하는지 적거나 레퍼런스를 하나 넣어 주세요.' },
  hum: { title: '선율을 읽지 못했습니다.', text: '조용한 곳에서 마이크 가까이, “따따따”처럼 음마다 끊어 불러 주세요.', retry: true },
  place: { title: '이 노래에 넣을 자리를 찾지 못했습니다.', text: '선율이 이 노래의 마디에 맞지 않았습니다. 더 짧게 흥얼거리거나 다른 노래를 골라 다시 해 보세요.' },
  own: { title: '소리를 악기로 만들지 못했습니다.', text: '소리가 너무 작거나 짧습니다. 마이크 가까이에서 “아” 하고 1초쯤 내거나, “아, 오, 쿵, 치”처럼 끊어서 내 주세요.', retry: true },
  brag: { title: '고친 내용을 읽지 못했습니다.', text: '주소가 잘렸거나, 보낸 뒤에 이 노래가 바뀌었습니다. 주소를 처음부터 끝까지 다시 넣어 보세요. 원래 노래는 그대로 들을 수 있습니다.' },
  photo: { title: '이 사진은 읽지 못했습니다.', text: 'jpg, png, webp 사진으로 다시 골라 주세요.' },
  film: { title: '영상을 끝까지 담지 못했습니다.', text: '다른 화면으로 넘어가면 끊깁니다. 이 화면을 켜 둔 채 다시 눌러 주세요.', retry: true },
  record: { title: '이 기기가 영상을 담지 못했습니다.', text: '그림은 “그림 저장”으로 받을 수 있습니다.' },
  play: (online, lost) => online && lost ? { title: '다시 연주하지 못했습니다.', text: '악기 소리를 다 받지 못했습니다. 인터넷을 확인하고 다시 눌러 주세요.', retry: true } : online ? { title: '다시 연주하지 못했습니다.', text: '이 기기의 메모리가 모자랄 수 있습니다. 위의 원래 연주는 그대로 들립니다.', retry: true } : { title: '인터넷이 끊겼습니다.', text: '연결한 뒤 다시 눌러 주세요.', retry: true },
};
export const noticeHtml = n => `<p role="status">${n.title ? `<b>${n.title}</b> ` : ''}${n.text}</p>${n.retry ? '<button type="button">다시 하기</button>' : ''}`;
