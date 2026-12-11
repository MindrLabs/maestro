export type Locale = 'ko' | 'zh' | 'en'

const LOCALES: readonly Locale[] = ['ko', 'zh', 'en']
const FALLBACK_LOCALE: Locale = 'en'

const KO_MESSAGES = {
  'app.title': '연주',
  'options.boolPedal': '페달을 밟았는지 뗐는지만 기록하기',
  'score.label': '악보',
  'score.placeholder': '악보를 끌어다 놓거나 눌러서 고르세요',
  'score.notScore': 'MusicXML 악보가 아니에요. .musicxml, .mxl, .xml 파일을 골라 주세요.',
  'score.missing': '연주할 MusicXML 악보를 먼저 골라 주세요.',
  'composer.label': '스타일',
  'composer.loading': '스타일 목록을 불러오고 있어요.',
  'composer.failed': '스타일 목록을 불러오지 못했어요.',
  'job.keepPianoParts': '피아노 파트 남기기',
  'job.perform': '{composer} 스타일로 연주하기',
  'job.listen': '피아노 소리로 바꾸기',
  'job.status.waiting': '대기',
  'job.status.running': '진행 중',
  'job.status.done': '완료',
  'failure.keepPianoParts':
    '악보에서 피아노 파트를 고르지 못했어요. 파일이 깨지지 않았는지, 파트별(partwise)로 저장한 MusicXML인지, 음높이가 있는 파트가 들었는지 확인한 뒤 다시 연주를 만드세요.',
  'failure.perform':
    '고른 스타일로 연주하다가 오류가 났어요. 서버 로그를 확인한 뒤 다시 연주를 만드세요.',
  'failure.task': '연주를 만들다가 오류가 났어요. 서버 로그를 확인한 뒤 다시 연주를 만드세요.',
  'failure.taskCancelled': '작업이 중간에 멈췄어요. 다시 연주를 만드세요.',
  'failure.jobCancelled': '{job} 단계가 중간에 멈췄어요. 다시 연주를 만드세요.',
  'failure.rejected':
    '서버가 요청을 받아들이지 않았어요. 고른 악보와 옵션을 확인한 뒤 다시 연주를 만드세요.',
  'failure.serverFailed':
    '연주 서버에서 오류가 났어요. 서버 로그를 확인한 뒤 다시 연주를 만드세요.',
  'failure.missingMidi':
    '연주는 끝났지만 MIDI를 받지 못했어요. 서버 로그를 확인한 뒤 다시 연주를 만드세요.',
  'failure.disconnected':
    '연주 서버와 연결이 끊겼어요. 서버가 켜져 있는지 확인한 뒤 다시 연주를 만드세요.',
  'failure.unreachable':
    '연주 서버에 연결하지 못했어요. 프로젝트 폴더에서 model-compose up으로 서버를 띄운 뒤 다시 연주를 만드세요.',
  'unreachable.detail':
    '프로젝트 폴더에서 model-compose up으로 서버를 띄운 뒤 이 페이지를 새로고침하세요.',
  'audioFailure.unreachable':
    '연주 서버에 연결하지 못해 피아노 소리로 바꾸지 못했어요. 서버가 켜져 있는지 확인한 뒤 연주를 다시 만드세요. MIDI 파일은 아래에서 받을 수 있어요.',
  'audioFailure.serverFailed':
    '피아노 소리로 바꾸지 못했어요. 서버 로그를 확인하세요. MIDI 파일은 아래에서 받을 수 있어요.',
  'audioFailure.undecodable':
    '피아노 소리로 바꾼 WAV를 브라우저에서 읽지 못했어요. 다른 브라우저에서 연주를 다시 만드세요. MIDI 파일은 아래에서 받을 수 있어요.',
  'panel.lead.idle': '악보를 연주한 MIDI로 바꿔요.',
  'panel.lead.running': '연주를 만들고 있어요.',
  'panel.lead.done': '연주를 만들었어요.',
  'panel.lead.failed': '연주를 만들지 못했어요.',
  'panel.lead.unreachable': '연주 서버에 연결하지 못했어요.',
  'panel.feature.keep.title': '피아노 파트만 남겨요',
  'panel.feature.keep.body':
    '피아노 파트만 남기고 나머지 악기를 빼요. 피아노 파트가 없으면 건반 파트를, 건반 파트도 없으면 멜로디 파트를 남겨요.',
  'panel.feature.perform.title': '사람처럼 연주해요',
  'panel.feature.perform.body': '고른 스타일에 맞춰 VirtuosoNet이 템포, 셈여림, 페달을 붙여요.',
  'panel.feature.download.title': 'WAV와 MIDI로 받아요',
  'panel.feature.download.body':
    '끝나면 이 자리에서 연주를 들어 보고 WAV와 MIDI 파일로 받을 수 있어요.',
  'panel.running.note': '이 창을 닫지 마세요. 악보 길이에 따라 몇 분 걸려요.',
  'panel.done.summary': '{composer} 스타일로 연주했어요.',
  'panel.done.wav': 'WAV 받기',
  'panel.done.midi': 'MIDI 받기',
  'panel.done.anotherScore': '다른 악보 고르기',
  'panel.failed.status': '오류',
  'panel.action.reload': '페이지 새로고침',
  'panel.action.perform': '연주 만들기',
  'player.position': '{title} 재생 위치',
  'player.play': '재생',
  'player.pause': '일시정지',
}

export type MessageKey = keyof typeof KO_MESSAGES

type Messages = Record<MessageKey, string>

const EN_MESSAGES: Messages = {
  'app.title': 'Perform',
  'options.boolPedal': 'Record only whether the pedal is down or up',
  'score.label': 'Score',
  'score.placeholder': 'Drop a score here or click to choose one',
  'score.notScore': "That isn't a MusicXML score. Choose a .musicxml, .mxl or .xml file.",
  'score.missing': 'Choose a MusicXML score to perform first.',
  'composer.label': 'Style',
  'composer.loading': 'Loading the styles.',
  'composer.failed': "Couldn't load the styles.",
  'job.keepPianoParts': 'Keep the piano parts',
  'job.perform': 'Perform in the style of {composer}',
  'job.listen': 'Render the piano sound',
  'job.status.waiting': 'Waiting',
  'job.status.running': 'In progress',
  'job.status.done': 'Done',
  'failure.keepPianoParts':
    "Couldn't find the piano parts in the score. Check that the file isn't damaged, that it's a partwise MusicXML and that it has a part with pitched notes, then create the performance again.",
  'failure.perform':
    'Something went wrong while performing in the chosen style. Check the server log, then create the performance again.',
  'failure.task':
    'Something went wrong while creating the performance. Check the server log, then create the performance again.',
  'failure.taskCancelled': 'The job stopped partway through. Create the performance again.',
  'failure.jobCancelled': 'The "{job}" step stopped partway through. Create the performance again.',
  'failure.rejected':
    "The server didn't accept the request. Check the score and options you chose, then create the performance again.",
  'failure.serverFailed':
    'The performance server ran into an error. Check the server log, then create the performance again.',
  'failure.missingMidi':
    'The performance finished, but no MIDI came back. Check the server log, then create the performance again.',
  'failure.disconnected':
    'Lost the connection to the performance server. Make sure the server is running, then create the performance again.',
  'failure.unreachable':
    "Couldn't reach the performance server. Start it with model-compose up in the project folder, then create the performance again.",
  'unreachable.detail':
    'Start the server with model-compose up in the project folder, then reload this page.',
  'audioFailure.unreachable':
    "Couldn't reach the performance server, so the piano sound wasn't rendered. Make sure the server is running, then create the performance again. You can still download the MIDI file below.",
  'audioFailure.serverFailed':
    "Couldn't render the piano sound. Check the server log. You can still download the MIDI file below.",
  'audioFailure.undecodable':
    "This browser couldn't read the rendered WAV. Create the performance again in another browser. You can still download the MIDI file below.",
  'panel.lead.idle': 'Turns a score into a performed MIDI.',
  'panel.lead.running': 'Creating the performance.',
  'panel.lead.done': 'The performance is ready.',
  'panel.lead.failed': "Couldn't create the performance.",
  'panel.lead.unreachable': "Couldn't reach the performance server.",
  'panel.feature.keep.title': 'Keeps only the piano',
  'panel.feature.keep.body':
    'Keeps the piano parts and drops every other instrument. Without a piano part it keeps the keyboard parts, and without those, the melody.',
  'panel.feature.perform.title': 'Plays like a person',
  'panel.feature.perform.body':
    'VirtuosoNet adds tempo, dynamics and pedaling to match the style you chose.',
  'panel.feature.download.title': 'Comes as WAV and MIDI',
  'panel.feature.download.body':
    "When it's done, listen to the performance right here and download it as WAV and MIDI files.",
  'panel.running.note': 'Keep this window open. It takes a few minutes, depending on the score.',
  'panel.done.summary': 'Performed in the style of {composer}.',
  'panel.done.wav': 'Download WAV',
  'panel.done.midi': 'Download MIDI',
  'panel.done.anotherScore': 'Choose another score',
  'panel.failed.status': 'Error',
  'panel.action.reload': 'Reload the page',
  'panel.action.perform': 'Create the performance',
  'player.position': '{title} playback position',
  'player.play': 'Play',
  'player.pause': 'Pause',
}

const ZH_MESSAGES: Messages = {
  'app.title': '演奏',
  'options.boolPedal': '踏板只记录踩下或松开',
  'score.label': '乐谱',
  'score.placeholder': '把乐谱拖到这里，或点击选择',
  'score.notScore': '这不是 MusicXML 乐谱。请选择 .musicxml、.mxl 或 .xml 文件。',
  'score.missing': '请先选择要演奏的 MusicXML 乐谱。',
  'composer.label': '风格',
  'composer.loading': '正在加载风格列表。',
  'composer.failed': '无法加载风格列表。',
  'job.keepPianoParts': '保留钢琴声部',
  'job.perform': '以{composer}的风格演奏',
  'job.listen': '转换成钢琴声音',
  'job.status.waiting': '等待中',
  'job.status.running': '进行中',
  'job.status.done': '已完成',
  'failure.keepPianoParts':
    '没能从乐谱中找出钢琴声部。请确认文件没有损坏、是按声部（partwise）保存的 MusicXML，并且含有带音高的声部，然后重新生成演奏。',
  'failure.perform': '按所选风格演奏时出错了。请查看服务器日志，然后重新生成演奏。',
  'failure.task': '生成演奏时出错了。请查看服务器日志，然后重新生成演奏。',
  'failure.taskCancelled': '任务中途停止了。请重新生成演奏。',
  'failure.jobCancelled': '“{job}”步骤中途停止了。请重新生成演奏。',
  'failure.rejected': '服务器没有接受请求。请检查所选的乐谱和选项，然后重新生成演奏。',
  'failure.serverFailed': '演奏服务器出错了。请查看服务器日志，然后重新生成演奏。',
  'failure.missingMidi': '演奏已完成，但没有收到 MIDI。请查看服务器日志，然后重新生成演奏。',
  'failure.disconnected': '与演奏服务器的连接断开了。请确认服务器正在运行，然后重新生成演奏。',
  'failure.unreachable':
    '无法连接演奏服务器。请在项目文件夹中用 model-compose up 启动服务器，然后重新生成演奏。',
  'unreachable.detail': '请在项目文件夹中用 model-compose up 启动服务器，然后刷新此页面。',
  'audioFailure.unreachable':
    '无法连接演奏服务器，没能转换成钢琴声音。请确认服务器正在运行，然后重新生成演奏。MIDI 文件仍可在下方下载。',
  'audioFailure.serverFailed': '没能转换成钢琴声音。请查看服务器日志。MIDI 文件仍可在下方下载。',
  'audioFailure.undecodable':
    '浏览器无法读取转换好的 WAV。请换一个浏览器重新生成演奏。MIDI 文件仍可在下方下载。',
  'panel.lead.idle': '把乐谱变成演奏好的 MIDI。',
  'panel.lead.running': '正在生成演奏。',
  'panel.lead.done': '演奏已生成。',
  'panel.lead.failed': '没能生成演奏。',
  'panel.lead.unreachable': '无法连接演奏服务器。',
  'panel.feature.keep.title': '只保留钢琴声部',
  'panel.feature.keep.body':
    '保留钢琴声部，去掉其他乐器。没有钢琴声部时保留键盘声部，连键盘声部也没有时保留旋律声部。',
  'panel.feature.perform.title': '像真人一样演奏',
  'panel.feature.perform.body': 'VirtuosoNet 按所选风格加上速度、力度和踏板。',
  'panel.feature.download.title': '以 WAV 和 MIDI 下载',
  'panel.feature.download.body': '完成后可以直接在这里试听演奏，并下载 WAV 和 MIDI 文件。',
  'panel.running.note': '请不要关闭此窗口。根据乐谱长短，需要几分钟。',
  'panel.done.summary': '已用{composer}的风格演奏。',
  'panel.done.wav': '下载 WAV',
  'panel.done.midi': '下载 MIDI',
  'panel.done.anotherScore': '选择其他乐谱',
  'panel.failed.status': '错误',
  'panel.action.reload': '刷新页面',
  'panel.action.perform': '生成演奏',
  'player.position': '{title} 播放位置',
  'player.play': '播放',
  'player.pause': '暂停',
}

const MESSAGES: Record<Locale, Messages> = {
  ko: KO_MESSAGES,
  zh: ZH_MESSAGES,
  en: EN_MESSAGES,
}

const EN_COMPOSERS = {
  Bach: 'Bach',
  Balakirev: 'Balakirev',
  Beethoven: 'Beethoven',
  Brahms: 'Brahms',
  Chopin: 'Chopin',
  Debussy: 'Debussy',
  Glinka: 'Glinka',
  Haydn: 'Haydn',
  Liszt: 'Liszt',
  Mozart: 'Mozart',
  Prokofiev: 'Prokofiev',
  Rachmaninoff: 'Rachmaninoff',
  Ravel: 'Ravel',
  Schubert: 'Schubert',
  Schumann: 'Schumann',
  Scriabin: 'Scriabin',
}

type Composer = keyof typeof EN_COMPOSERS

const COMPOSERS: Record<Locale, Record<Composer, string>> = {
  ko: {
    Bach: '바흐',
    Balakirev: '발라키레프',
    Beethoven: '베토벤',
    Brahms: '브람스',
    Chopin: '쇼팽',
    Debussy: '드뷔시',
    Glinka: '글린카',
    Haydn: '하이든',
    Liszt: '리스트',
    Mozart: '모차르트',
    Prokofiev: '프로코피예프',
    Rachmaninoff: '라흐마니노프',
    Ravel: '라벨',
    Schubert: '슈베르트',
    Schumann: '슈만',
    Scriabin: '스크랴빈',
  },
  zh: {
    Bach: '巴赫',
    Balakirev: '巴拉基列夫',
    Beethoven: '贝多芬',
    Brahms: '勃拉姆斯',
    Chopin: '肖邦',
    Debussy: '德彪西',
    Glinka: '格林卡',
    Haydn: '海顿',
    Liszt: '李斯特',
    Mozart: '莫扎特',
    Prokofiev: '普罗科菲耶夫',
    Rachmaninoff: '拉赫玛尼诺夫',
    Ravel: '拉威尔',
    Schubert: '舒伯特',
    Schumann: '舒曼',
    Scriabin: '斯克里亚宾',
  },
  en: EN_COMPOSERS,
}

function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value)
}

function detectLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const primary = language.split('-')[0].toLowerCase()

    if (isLocale(primary)) {
      return primary
    }
  }

  return FALLBACK_LOCALE
}

export const LOCALE = detectLocale([...(navigator.languages ?? []), navigator.language ?? ''])

export function translate(key: MessageKey, values: Record<string, string> = {}): string {
  return MESSAGES[LOCALE][key].replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    Object.hasOwn(values, name) ? values[name] : placeholder,
  )
}

export function composerName(composer: string): string {
  const names = COMPOSERS[LOCALE]
  return Object.hasOwn(names, composer) ? names[composer as Composer] : composer
}
