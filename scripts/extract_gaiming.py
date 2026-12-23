"""Build the reading index and study cards for the supplied GB18030 edition."""
import argparse
from collections import Counter
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re

INPUT = Path('/Users/alaric.yang/.t3/userdata/attachments/b0467b0a-3cde-4fb8-b222-5e068ce07626-38f4001d-270b-45bb-95fc-fc89bac218db-txt.txt')
OUTPUT = Path(__file__).resolve().parents[1] / 'public/gaiming/knowledge.json'
SERIES = {
    'story': '正文 · 自动摘录',
    'dao': '道 · 底层心法', 'shu': '术 · 实操技法', 'pianwai': '篇外 · 专题精讲',
    'fanwai': '番外 · 修行与功法', 'main-core': '正文 · 核心干货',
}
TOPICS = {
    'dao-mindset': ('心法与底层之道', '心法', 'cinnabar', '从动机、选择与因果读作者的改命观。',
                    '修行 正念 因果 业力 福报 贪念 正道 执着 觉察 利他 正心 护法 改命 戒贪 修心'),
    'fengshui': ('阳宅与环境风水', '风水', 'gold', '梳理住宅格局、方位和环境案例。',
                 '风水 化煞 吉凶位 阳宅 开门 住宅 床位 厕所 气口 缺宫 煞气 户型 缺角 靠山 宫位 财位 房子 境煞 风煞 坎1宫 离9宫'),
    'divination': ('预测术数与外应', '术数', 'indigo', '辨析起卦、命宫、择日和外应的不同口径。',
                   '八字 占卜 预测 外应 梅花 六爻 八卦 择吉 术数 流年 太岁 算命 命宫 起卦 吉日 三元命 命理 卦象 称骨 婚配 大运'),
    'digital-avatar': ('数字磁场与头像姓名', '数字', 'cinnabar', '对照八星数组、头像构图与姓名用字。',
                       '头像 手机 车牌 磁场 八星 五鬼 六煞 姓名 延年 天乙 绝命 尾号 祸害 名字 数组'),
    'xiangshu-daoyi': ('象数疗法与道医偏方', '象数', 'jade', '索引书中象数、民俗偏方与个案，不作诊疗依据。',
                       '象数 祝由 偏方 道医 配方 药方 念数 牙痛 腰痛 鼻炎 近视 麦粒肿 血糖 高血压 扁平疣 甲状腺 糖尿病 咳嗽 癌症 疗法 扁桃体'),
    'qigong-energy': ('功法导引与精气神', '功法', 'jade', '整理书中导引姿势、呼吸和收摄注意力的细节。',
                      '气功 金刚功 手印 辟谷 站桩 养神 丹田 功法 精气神 气沉 呼吸 经络 六字诀 采日光 升阳跳 洗心 五行能量 断食'),
    'face-wuxing': ('面相五官与五行穿衣', '五行', 'gold', '对照五官取象、地支色系和穿衣次序。',
                    '面相 穿衣 五官 五行人 眉毛 鼻子 鼻梁 额头 悬针纹 手相 朝天鼻 五行生克 九宫五行 颜色'),
    'psychology-cultivation': ('心理认知与红尘修行', '心理', 'indigo', '透过日常交往辨认认知偏差、情绪和行为习惯。',
                               '心理 内耗 注意力 情绪 认知 关系 沟通 感情 思维 学习 反思 习惯 感受 意识 投射 偏差 效应'),
}
CORE = re.compile('风水|面相|八字|占卜|象数|头像|手机|车牌|气功|金刚功|吉凶|化解|预测|外应|梅花|六爻|五行|八卦|九宫|磁场|八星|五鬼|六煞|祝由|手印|偏方|道医|辟谷|站桩|养神|丹田|功法|修行|业力|福报|择吉|心理|能量|口诀|术数|格局|流年|化煞|太岁|护法|正念|因果|内耗|穿衣'
                  '|注意力|气场|命宫|贪念|改命|太极|姓名|算命|番外[：【]')
HEADER = re.compile(r'^(?:第([0-9]+)(?:章|篇(?=【))?|番外)(.*)$')
NOISE = re.compile(
    r'本小章还未完[^！!\n]*[！!]?|小主，这个章节后面还有哦[^！!\n]*[！!]?|'
    r'[（(](?:评论见图|见下图|见图|[^()（）\n]*\?\?[^()（）\n]*)[）)]\?*|\?{2,}|'
    r'[^\n]*(?:爱下电子书|ixdzs|『还在连载中|点我头像进群)[^\n]*', re.I)


def chapters(text):
    # Detect headers before stripping ideographic indentation. Numbers repeat and skip.
    rows = []
    for line in text.replace('shuhaige.net', '').splitlines():
        m = HEADER.fullmatch(line)
        if m:
            number, title = m.groups()
            if number:
                label = f'第{number}章'
                series = ('pianwai' if '篇外' in title else 'dao' if re.search('（道(?:/术)?）', title)
                          else 'shu' if '（术）' in title else 'main-core' if CORE.search(title) else None)
                title = re.sub(r'（(?:道|术|道/术)）$', '', title)
                title = re.sub(r'^【?篇外[：【】]*', '', title).rstrip('】') if series == 'pianwai' else title
            else:
                series = 'fanwai'
                prefix = re.match(r'1－[123]|【篇外[12]|修行修自己\d+|万物皆可为我所用\d+|拜师\d+', title)
                label = '番外' + (prefix[0].lstrip('【').replace('－', '-') if prefix else '')
                if prefix:
                    title = title[prefix.end():].strip('：】') or title
            rows.append((label, title or '（原书未题名）', series, []))
        elif rows:
            clean = NOISE.sub('', line).strip()
            if clean and not re.fullmatch(r'[?？\W]+', clean):
                rows[-1][3].append(clean)
    return rows

DISCLAIMER = '书中个案，仅供参考，不适即停，必要时遵医嘱，不替代诊疗。'
# Each pair of search keys must occur together in the same source line. Keep zeros,
# alternatives and the two different printed separators intact.
RECIPES = {
    '番外1-1': ('腰背与骨骼', '''
腰痛 60
腰痛 6000
腰痛，痔疮 820.640.30
腰椎病严重 6000·540·430
腰痛（外伤型） 6000·50
受寒腰痛 60·70·40
受寒腰痛 0006000
腰间盘脱出 7000·00100·6660
腰间盘脱出 6660·7000
摔伤尾椎骨 7000·05000·650·80
腰胯旧疾 6500·3700
腰椎增生 2650·380
腰椎病和坐骨神经痛 650·00700
'''),
    '番外1-2': ('肠胃消化', '''
胃痛 640·380
胃痛，腹胀 40·70
胃痛，（气滞郁热） 070·40
胃痛，（脾胃虚寒） 80·260
胃堵呕吐 40·720·60
胃痛吐酸水 70·80
饮食后胃不舒服 720
胃胀痛 40·820
胃气排不出 0300·070·160·050
烧心 7200
打嗝不止 260·530
腹胀 3820
腹痛拉肚子 50·80
便溏 20·650
五更泻 1650·3820
'''),
    '番外1-3': ('头眼心与情绪', '''
劳累突然头晕 430
眩晕，双面红 820·640
看书时头脑疲劳不清 60·50
心肾不交，虚烦不眠 400
眼疲劳 650
眼眶，眼球胀痛 160·040·003
双眼干涩，痒 400.050
双目干涩 300·030
迎风流泪 4300·4380
眼皮跳一个月 400·70
生气，头晕头痛，失眠，心慌 650·430·820
春补郁闷压抑 430·20
暴躁易怒 600·040
'''),
}
# For narrative cases the symptom and formula can be on different lines.
CASES = [
    (99, '晕车象数', '070', '晕车与止痛', '晕车', ''),
    (313, '牙痛', '000?777?000', '晕车与止痛', '牙痛等疼痛', '原文两处分隔符为问号，存疑。书中强调痛止即停。'),
    (313, '保护牙齿', '1600·7200', '晕车与止痛', '日常护齿', '书中另列的日常用例，与止痛分开。'),
    (172, '思虑过重', '650', '头眼心与情绪', '思虑过重引起的头痛', ''),
    (874, '感冒鼻子不通气', '20.60.50', '头眼心与情绪', '感冒鼻塞', ''),
]


def xiangshu(source):
    recipes = []

    def add(label, group, symptom, formula, note=''):
        recipes.append(dict(id=f'xs-{len(recipes)+1:02}', symptomGroup=group,
                            symptom=symptom.replace('，（', '（'), formula=formula,
                            note=note + DISCLAIMER, chapterLabel=label))

    for label, (group, items) in RECIPES.items():
        for pair in items.strip().splitlines():
            symptom, formula = pair.split()
            pattern = rf'{re.escape(symptom)}[^\n]*?(?<![\d·.]){re.escape(formula)}(?![\d·.])'
            if not re.search(pattern, source[label]):
                raise ValueError(f'{label} 未核到 {pair}')
            add(label, group, symptom, formula)
    for n, anchor, formula, group, symptom, note in CASES:
        label = f'第{n}章'
        if anchor not in source[label] or formula not in re.findall(r'\d+(?:[.?·]\d+)*', source[label]):
            raise ValueError(f'{label} 未核到 {anchor} / {formula}')
        add(label, group, symptom, formula.replace('?', '·'), note)
    return dict(
        readingRules=[
            '按书中先天八卦之数配后天八卦之象的说法，逐位单读，6000 读作“六零零零”。',
            '点号 . 或 · 不读，只在组间停顿。保留开头的零和重复数字。',
            '书中主张默念，认为出声耗气，也可能干扰身边敏感的人。',
            '不必强加意念，重在心脑合一，留意自己有没有走神。'],
        stopWarnings=[
            DISCLAIMER,
            '原书把病灶处的轻微反应视为无碍，但强调头、心、胃任何一处不适必须立即停止，解释为三处连接内在潜意识。',
            '书中将“上火”解作有效但偏燥、需要调方。此为作者解释，不能据此判断疗效或继续忍受不适。',
            '第313章称 000 是强烈加强，不可久念，痛止即停。'],
        ineffectiveReasons=[
            '第905章从嘴念心未念谈形到神不到，把走神归为心脑不一。',
            '第874章建议先排查居住环境中作者所说的风水伤损。',
            '体质、感受和持续性因人而异。作者以“万物皆可为我所用”提醒读者，不合适就换方法。'],
        recipes=recipes)


STARS = [
    ('延年', '19 78 34 26', '金，能力与担当，过强则压力大', '心、头、睡眠、肩背及肝', '留意强势和脾气，以担当平衡六煞。'),
    ('天乙（天医）', '13 49 68 27', '土，善良包容，主信仰、财富与感情', '心脑血管', '过重宜疏散利他，善良也要有分寸。'),
    ('生气', '14 39 67 28', '木，乐观有生机，过重易懒散', '积怨与肠胃', '以乐观平息火气，避免随遇而安变成懒散。'),
    ('伏位', '11 22 33 44 66 77 88 99', '木，延续和持续消耗', '焦虑与安全感', '书中未单列相制口诀，通则是修脾气。'),
    ('六煞', '16 38 47 29', '水，观察敏锐，心思细腻而敏感', '情绪、手脚冰凉及腹泻', '延年金制六煞水，以责任和担当化解敏感。'),
    ('祸害', '17 23 89 46', '土，擅言辞，易犟嘴、逞强', '口腔、眼耳、气管、咽喉及胸腔', '原诀未列，作者补充以天医的善良和生气的乐观化解。'),
    ('五鬼', '18 36 79 24', '火，灵感多、反应快，思绪易飘忽', '心脏、血液、睡眠与免疫', '生气木降五鬼火，以乐观化解火气。'),
    ('绝命', '12 48 37 69', '金，重朋友，敢冒险，易冲动走极端', '肾、泌尿生殖系统及肝', '天医土制绝命金，以善良化解暴躁。'),
]


def baxing(source):
    combinations = re.findall(r'组合：([0-9/，]+)', source['第490章'])
    stars = []
    for i, (name, numbers, traits, health, remedy) in enumerate(STARS):
        pairs = numbers.split()
        if sorted(pairs) != sorted(combinations[i].replace('/', '').split('，')):
            raise ValueError(f'第490章 {name} 数组不符')
        stars.append(dict(name=name, polarity='四吉星' if i < 4 else '四凶星',
                          pairs=[p if p == p[::-1] else f'{p}/{p[::-1]}' for p in pairs],
                          traits=traits, healthNote='书中取象，非诊断依据。' + health + '。', remedyNote=remedy))
    return dict(
        threeElementsRule=[
            '第913章的三个要素是大门（气口）、位置（床头朝向或座椅后背朝向）、人（命宫）。门与位置、人与门、人与位置分别对照。',
            '第488、490章左手八星掌中诀，指尖东四命 1349，指根西四命 2786。同派为吉，上下跨派为凶，同指上下为绝命。',
            '第890、892章强调吉星过重也有偏向，化解归根结底是修脾气。'],
        stars=stars, phoneAndPlateNotes=[
            '第358、841章把相邻两数作一组，正反同星，手机号尾号能量最强。9 结尾主累，重复叠加加重，具体看与哪一星组合。',
            '第423章以车牌号中 7 的左、中、右位置对应剐蹭部位。此为书中取象，不能据此判断行车风险。',
            '第915章可略过字母，也可按 A=1、B=2 依次至 Z=26，合并原有数字再读。',
            '河图按一六水、二七火、三八木、四九金、五十土取数。外五行另有对应，两法都看相克及对人的生耗。',
            '外五行另避相冲（差6为冲）与相绝。八绝为 1-8、1-9、7-11、7-12、4-10、3-5、3-6、2-6，勿将 2-5 列入。'])


PRACTICES = [
    ('sun', '采日光功', '第23章', '以简化的日光功体会放松。',
     ['书中以清晨在院中练习为例。', '全身放松，手心向阳，无须复杂步法。'],
     ['原书提醒不要久晒。朝向阳光不等于直视太阳。']),
    ('attention', '洗心养神功完整版', '第47章、番外篇外2', '从六种感受收摄注意力，觉察当下。',
     ['眼看颜色或形状，一次选一种。', '耳听周围不同的声音。', '鼻辨细微的气味。',
      '舌在慢饮慢食中辨味。', '身感受脚底触地、手的触觉或风拂皮肤。', '意在安静时如实觉察念头。'],
     ['姿势只是辅助，重点在持续觉察。']),
    ('hands', '养心补肾能量手印', '第80章', '分辨基础手印与加强手印。',
     ['两手分别将拇指、中指、无名指指尖捏合，其余手指伸展。', '加强版再将食指卷曲到大拇指指根。', '左右手可分开做，也可同时做。'],
     ['原章涉及分娩个案，作者强调安全优先、听从医生意见。']),
    ('jump', '升阳跳 / 回春功', '第170章', '辨认举手、弹跳和敦踵三个动作。',
     ['双手举过头顶，打开腋下。', '以前脚掌发力轻弹。', '脚后跟轻点地，书中称敦踵。'],
     ['书中给老人的简化动作是踮脚，前脚掌不离地。']),
    ('baths', '五行能量净化法', '第171章、第172章', '区分外在环境体验与自身状态。',
     ['到户外感受自然风，称风浴。', '书中以阳气足时洗澡为水浴。', '晒太阳为火浴。', '亲近林木绿地为木浴。', '在草坪打滚为土浴。'],
     ['第171章列举时写“金浴”，第172章举例讲“木浴”，此处依实际举例。', '内外有别，原章提醒艾灸过量可能睡不好。']),
    ('stance', '气沉丹田与站桩细节', '第305章、第826章、番外万物皆可为我所用2', '区分下丹田的意象与腹部起伏。',
     ['书中定位在脐后肾前的中脉处，不在肚皮上。', '虚领顶劲，承浆微收、玉枕轻提。',
      '含胸拔背，沉肩坠肘，松腰坐胯，膝微曲。', '重心先落脚后跟，后渐移向涌泉。', '呼吸绵长轻缓，顺其自然。'],
     ['吸入的空气到肺，勿把鼓腹或收腹当成气沉丹田的标准。']),
    ('breath', '六字诀吐纳功法', '第845章', '按书中六字顺序理解吐纳节律。',
     ['面向太阳，避开风口。', '叩齿、赤龙搅海，轻咽津液。', '次序为嘘肝、呵心、呼脾、嘶肺、吹肾、嘻三焦。',
      '微低头口呼气，微仰头鼻吸气。', '书中要求吸气时间≥呼气时间。', '每字六遍，6×6=36 遍为一个小周天。'],
     ['只出气不出声，切忌出声闻口耳。', '勿强跟视频中他人的呼吸节拍。']),
    ('jingang', '金刚功与经络自检', '第845章、第905章、第914章', '区分功法版本、触感观察和收功后的反应。',
     ['作者具体指张至顺道长的金刚功。', '书中另述沿经络推按、逐处感受能否按透。', '另一个观察法为捏皮、擀皮，留意皮肤能否随手移动。', '收功后观察汗能否收住。'],
     ['书中以汗为心液，提醒避免暴汗伤肾精。', '触感与出汗均不能用来自行诊断。']),
]


def clothing():
    rows = [
        ('寅卯', '春', '木', '绿', '东', '#508557', '木生火，寅卯日穿红色。'),
        ('巳午', '夏', '火', '红', '南', '#B84235', '火生土，巳午日穿黄色。'),
        ('申酉', '秋', '金', '白', '西', '#F7F6F1', '金生水，申酉日穿黑色。'),
        ('亥子', '冬', '水', '黑', '北', '#23262B', '水生木，亥子日穿绿色。'),
        ('辰未戌丑', '四季末', '土', '黄', '中央', '#D3A132', '土生金，辰未戌丑日穿白色。'),
    ]
    return dict(
        overview='第114、175、379、383、491章。掌中诀以地支本色定位，穿衣另取当日地支生出的颜色。色样为示意。',
        usageGuide=['从寅日起，两天红一白、两天黄一白、两天黑一白、两天绿一白。每季末的土日都配白。',
                    '分上下时以上面代表自己，分内外时以里面代表自己。被生最佳，比和次之，我克为财，我生为耗，被克最差。',
                    '灰色偏白归金，偏黑归水。第491章还把对方制服的颜色纳入比较。'],
        palaceMnemonic=['上南下北，左东右西。', '戴九履一、左三右七、四二为肩、八六为足，中五。',
                        '东2绿木、西2白金、南1红火、北1黑水、余3黄土。这里数的是宫格数量。'],
        rules=[dict(branchGroup=b, season=s, element=e, color=c, direction=d, colorHex=h, note=n)
               for b, s, e, c, d, h, n in rows])


def avatar():
    lines = [
        (8, '不随便替人算命', '第158章也谈介入他人因果的后果，先考虑自己的话会怎样改变对方的选择。'),
        (859, '戒贪是终身功课', '第841章特别提醒，即使免费，宣称外力能解决99%的问题、诱发贪念的说法也不正。'),
        (902, '术只是工具', '以问题能否解决来取舍工具，避免执迷某一种术。'),
        (873, '人心才是最大的风水', '做外在调整时，也要看人的心念和待人方式。'),
        (693, '注意力就是生命力', '留意自己长期把注意力交给了谁、花在了什么事情上。'),
        (917, '努力可以化解业力', '把能做的事落实在行动上，别用业力解释一切而停止努力。'),
        (908, '精神内守', '把心思收回自己身上。第892章将八星的化解归结为修脾气。'),
        (897, '不迷信任何人', '保留独立判断，即使面对作者本人，也不要把自己的选择交给别人。'),
    ]
    return dict(
        avatarPrinciples=[
            '太极。先看完整画面的第一感受，观察主体大小、留白和构图能否聚气。',
            '阴阳。辨明暗分布，留意阴影与过亮形成的光煞。',
            '四象。书中把左青龙与男性、右白虎与女性相联，结合前朱雀、后玄武看主体偏向。',
            '五行。看颜色和所在位置的生克，例如红旗在乾6宫被解释为火克金。',
            '八卦九宫。叠图看宫位，书中以震巽配肝、离配心、坤艮配脾胃、乾兑配肺、坎配肾，不能据头像诊病。',
            '第821章以卡通头过大比作体静神不静，缺鼻子则联系财运和艮宫。眉形看粗细、走向，书中以细眉为敏感、上竖为果敢，剑眉指向太阳穴。'],
        nameTaboos=[
            '第148章主张名正言顺，不轻易改名。按书中传统看法，避过阳难担的大字、过阴不吉的字和阴阳性别颠倒。',
            '音律调和开口音和闭口音，字形兼顾结构，避免全横、全竖、全斜或全框。',
            '作者将乂、匕、刀、刂、戈、彡等归为带伤害意象的偏旁。',
            '两字三字皆可，书中偏好三字。大姓避过于简单的字，留意重名、生僻字、多音字、歧义和谐音。',
            '“人的名儿，树的影儿。”作者用树与影比喻人和名字，根本在修树本身。'],
        coreRedlines=[dict(title=t, detail=d, chapterLabel=f'第{n}章') for n, t, d in lines])


def quick_refs(rows):
    source = {l: '\n'.join(lines) for l, _, _, lines in rows}
    anchors = {
        23: '手心向阳', 47: '颜色或形状', 80: '食指卷曲', 170: '敦踵', 171: '金浴', 172: '木浴',
        305: '绵长轻缓', 826: '脐后肾前', 845: '切忌出声闻口耳', 905: '心脑不一', 914: '擀皮',
        358: '尾号', 488: '1349', 841: '7999', 844: '心思细腻', 890: '伏位', 892: '修脾气',
        913: '座椅后背', 915: '相差6', 114: '九宫', 175: '五行', 379: '两天红', 383: '上面是自己',
        491: '制服', 148: '树的影儿', 244: '光煞', 821: '鼻子', '番外篇外2': '眼、耳、鼻、舌、身、意',
        '番外万物皆可为我所用2': '玉枕',
    }
    for key, term in anchors.items():
        label = f'第{key}章' if isinstance(key, int) else key
        if term not in source[label]:
            raise ValueError(f'未核到 {label} {term}')
    return dict(xiangshu=xiangshu(source), baxing=baxing(source),
                gongfa=[dict(id=i, name=n, chapterLabel=l, goal=g, steps=s, cautions=c)
                        for i, n, l, g, s, c in PRACTICES],
                wuxingClothing=clothing(), avatarAndRedlines=avatar())


# Score whole statements, never a fixed prefix of a chapter. Negative features
# deliberately exclude speaker turns, deictic fragments and references to images.
STORY = re.compile(
    r'我(?!们|生|克)|威哥|陈总|陈太太|朱迪|老刘|师傅|老板|婆婆|嫂子|老公|陈锋|小智|番外|[你您他她它咱俺谁]|'
    r'师父|师兄|师叔|老师|先生|道长说|友友|粉丝|小伙伴|三合|阿[隆茵]|琪儿|杜乐|吴昊|星辰|古拉|'
    r'君君|青牛|白衣|蓝猫|老[哥板爷婆公妈爸]|大[爷师姐哥叔伙家]|姑娘|小伙|小[姐哥妹弟]|'
    r'点头|摇头|接着|哈哈|笑|问道|答道|说道|解释道|这位|那位|这人|那人|刚才|'
    r'[（）()]|图片|插图|看图|[上下见如截]图|图[中上里]|评论|头像进|群里|私信|微[X信]|公众号|'
    r'新书|本书|留言|出[版书]|分享|反馈|上一章|下一章|前面|后面|之前|上次|书友|读者|'
    r'第[0-9]+章|群主|链接|视频|抖音|进群|下单|截图|橱窗|昨天|今天|明天|那天|当时|现在|后来|竟然|突然|居然|果然|怪不得|好像|似乎|'
    r'小可爱|听书|爽文|先不着急|依次如下|具体如下|先看一下|又按照|'
    r'[啊呀吧嘛呗哦嗯哎噢哇唉啦呢哈嘿]|[?？…~～@]|[a-zA-Z]{3,}|[！!]{2}|'
    r'不用吃药|停药|治好|治愈|痊愈|速效|百分之百|百分百|立[即马]见效')
FRAGMENT = re.compile(
    r'^(?:[这那其此也但则又就才更还而并或可且故因所从跟给把被向连让对为在到和是有没不一]个|'
    r'这[个种些样就里时才次句]|那[个种些样就里时才次句]|这种|由于|之后|其中|其实也|还有|那么|'
    r'接下来|再说|再看|另外|也就是|比如说|举个|这样|然后|最后|否则|当然|而且|所以说|'
    r'如果说|第[一二三四五六七八九十0-9]+[章、，]|[\d一二三四五六七八九十]+[、.，]|[，、：])')
CAUTION = re.compile('切忌|不要(?!紧)|不宜|不能随|不可(?!能)|避免|千万[别不]|不适合|注意(?!力)|不建议|切勿|忌讳|大忌|出偏|反噬|勿用|不能用')
ACTION = re.compile('可以用|做法|方法是|先把|先将|要把|保持|依次(?!如下)|口诀|默念|呼吸|朝向|配方|步骤|要先|调整|捏合|举起|拍打|点地|叩齿|穿搭|穿衣|选[择用]|[0-9]+[·.][0-9]+')
CONCEPT = re.compile('是指|就是|称为|叫做|所谓|代表|对应|意味着|本质|原理|核心|关键|在于|取决于|根本|属于|五行|方位|为[木火土金水]|本来|之道|真正|最重要|区别')
LOGIC = re.compile('因为|所以|只要|只有|才能|就会|越.{1,8}越|如果|导致|影响|造成|容易|决定|通过|无论|一旦|往往|之所以|关系|有关|作用')
WORDS = {k: v[-1].split() for k, v in TOPICS.items()}


def classify(title, text, series):
    # Weight title terms more than incidental mentions in dialogue.
    def hits(term):
        return 15 * (term in title) + min(5, text.count(term))

    def weight(key):
        return sum(hits(w) for w in WORDS[key]) + 4 * (key == 'dao-mindset' and series == 'dao')

    key = max(WORDS, key=weight)
    if weight(key) == 0:
        key = 'psychology-cultivation'
    terms = [w for w in WORDS[key] if w in text or w in title]
    tags = sorted(terms, key=hits, reverse=True)[:4] or [TOPICS[key][1]]
    return key, tags


def tokens(line):
    chars = re.sub(r'\W', '', line)
    return set(zip(chars, chars[1:]))


def ranked(lines, title, tags):
    title_words = tokens(title)
    candidates = {}
    carry = ''
    for line in lines:
        line = re.sub(r'[（(][^（）()\n]*[）)]', '', line)
        line = re.sub(r'^.*?[：:]“', '', line)
        line = re.sub(r'”[^。？！]*[。？！]$', '', line)
        for part in re.split(r'(?<=[。！？；])', line):
            phrase = part.strip(' “”。！；')
            if not phrase:
                continue
            if (STORY.search(phrase) or re.search('[“”]|[：，、]$', phrase)
                    or any(phrase.count(a) != phrase.count(b) for a, b in ('《》', '【】', '「」', '‘’'))):
                carry = ''
                continue
            if carry and (len(phrase) < 12 and len(carry) < 12 or re.match('^(所以|也就|反之|否则|也会|因而|就会)', phrase)):
                phrase = carry + '。' + phrase
            carry = phrase if 5 <= len(phrase) <= 24 else ''
            if FRAGMENT.search(phrase) or not 12 <= len(phrase) <= 78:
                continue
            overlap = len(title_words & tokens(phrase))
            score = (min(3, overlap) * 4 + sum(3 for w in tags if w in phrase)
                     + 4 * bool(CONCEPT.search(phrase)) + 4 * bool(LOGIC.search(phrase))
                     + 3 * bool(CAUTION.search(phrase)) + 3 * bool(ACTION.search(phrase))
                     + 2 * bool(re.search('《|【|[0-9]|，', phrase)) + 2 * (20 <= len(phrase) <= 50)
                     - 4 * bool(re.match('^(所以|因为|但是|而|也|就|比如|其实|而是|换句话)', phrase)))
            candidates[phrase + '。'] = score
    chosen, seen = [], []
    for p in sorted(candidates, key=candidates.get, reverse=True):
        grams = tokens(p)
        if all(len(grams & old) < .62 * min(len(grams), len(old)) for old in seen):
            chosen.append(p)
            seen.append(grams)
    return chosen


# Dialogue-heavy cases need editorial abstracts instead of dialogue fragments.
# Physical index (not printed chapter number), interpretive note, three reading cues.
NOTES = """
912 跑轮里的仓鼠一直用力却走不出去。作者借这个比喻反思，遭遇变故而停下来时，人才有机会看见重复的路径。|忙碌会遮蔽方向|重大变故迫使人停步|觉醒从看清困局开始
913 拜师的等待让注意力从寻找特殊感应转向日常情绪。书中把一次内心波动也看成认识性格局限的入口。|别急着复制他人的感知|留意情绪出现的时刻|寻找反复触动自己的事
914 提高能力和帮助更多人听来像共同目标，师徒却对具体要走的路有分歧。理解志向还得追问它落实在哪里。|区分方向与能力|相同口号可能指向不同目标|用实例解释抽象的道
915 同一种行动可以出于保护他人，也可以出于保全个人利益。作者以发心解释为何相同行为背后的选择不同。|先看行动保护了谁|区分责任与自保|忙到精疲力尽也可能迷失方向
916 从关门之后仍能入门的经历，作者把求学时机比作果实成熟。等待期间需要照看，也得克制催熟的冲动。|机会与准备有关|放任可能错过时机|过度催促也有代价
917 旁观者看到有人付出很高代价，很容易归因为受骗。作者提醒，评价选择之前先弄清当事人看重的得失。|先承认信息有限|了解对方如何权衡|避免以聪明自居
918 拔牙前只凭口头询问便判断风险的例子，引出了专业责任和业力的区别。遇到差错先复查自己能改的环节。|口述情况可能不完整|检查专业准备是否充分|用改进行动回应失误
919 写作节奏放慢后，作者开始理解过去难以体会的心酸。感知在这里指亲历的感受，单凭分析难以还原。|忙碌会挤压感受的空间|听故事与感同身受有别|放松后留心情绪变化
920 一句显得真诚的请求也可能让人不好意思拒绝。作者把自己与旁观者的反应对照，辨认人情压力从哪里来。|真诚的表达也有说服力|难以拒绝是值得留意的信号|旁观者有不同视角
921 反复降低要求，容易让对方把第二个请求当成让步。章节把这种退而求其次的说法与自身情绪反应放在一起看。|辨认请求前后的变化|让步会改变比较基准|回看自己为何松口
922 对话中的仰望、示弱和打压轮番出现，接受者会主动补全一个动人的故事。阅读时要分清实际付出和想象。|赞美能拉近距离|贬低会动摇自我评价|想象可能放大感情投入
923 作者用手里的好牌比喻珍惜已有的关系。稳定的日常联结让人更清楚自己的选择，也更容易识别外来的诱惑。|重视日常相处|观察承诺与行为是否一致|把选择落在生活里
924 面对借直播牟利的质疑，作者从单次费用、平台分成和可接待人数拆解判断，区分有收费和靠它大量获利。|先看实际单价|扣除平台分成|考虑连线人数上限
925 争论让人看见一个矛盾，越盯着令人绝望的消息，越可能失去改变现状的心气，连劝人积极的人也会被激怒。|负面信息占用注意力|愤怒容易在对话中传递|辨认自己能改善的部分
926 以牺牲生命换取钱财的说法激起强烈情绪。作者把极端的情绪拉扯视为令人失去冷静的互动方式。|极端表述会制造紧迫感|关心可能变成过度卷入|情绪高涨时先暂停判断
927 对能否得到偏财的追问，暴露出希望靠预测获得确定感的冲动。作者认为反复起卦也改变不了眼前可做的事。|预测本身不改变结果|辨认反复求证的动机|先尽自己能尽的力
928 求问者把改变处境的希望寄托在特殊能力上。作者主动说明能力边界，把话题带回找工作和维持生活。|警惕对高人的过度想象|生计比打赏优先|改命需要自己参与
929 即使相信命理，也有把预测当成终局的风险。作者以修行人的命难以看准为例，强调收回分散在外的注意力。|推演有不确定性|避免宿命论|把精力放回当下
930 当一段关系被理解为一道关卡时，第一步是承认自己已经受影响。身边人的察觉甚至可能早于当事人。|觉察先于找到办法|留意周围人的反馈|允许暂时没有答案
931 亲耳听见的几句话也会被放进错误的语境。章节借家庭误会说明，在解释言语之前要核对谈话的对象和时间。|听见片段不等于了解全貌|回到谈话发生的场景|区分事实与推断
932 对同一个亲昵称呼，双方理解的关系边界截然不同。作者用追星者的联想说明，一点信号也可能被补成整套故事。|称呼的意义取决于语境|记录长度不能代替内容|询问对方介意的具体表述
933 面对前世与今生的种种解释，作者把现实生活的责任放在前面。占卜带来的意外答案仍需回到当下关系理解。|前世说法难以核实|卦象可能出乎意料|珍惜此刻的关系
934 一方坚信对方懂得自己的感受，另一方却担心连追问都会被误解。两种反应揭示了亲密关系中的揣测成本。|确信不代表双方认同|好奇可能被读作亲近|尊重对方表达的边界
935 反复贬低会让人逐渐把评价权交给对方。作者从一次勉强的互动里认出打压与精神控制之间的联系。|识别持续贬低|留意勉强答应的时刻|保留独立判断
936 当对方的意图逐渐摆到明面上，急着决定下一步反而容易被牵着走。书中把沉下心作为看清道路的前提。|先辨认自己的情绪|区分对方意图与己方选择|等心绪稳定再回应
937 是否恢复联系，在利弊分析和内心感受上出现相反答案。作者记录这种分歧，试图找出推动自己行动的情绪。|理清现实代价|承认想靠近的冲动|追问迫切感来自哪里
938 一份面面俱到的反思可以显示表达能力，但性格的变化需要更长时间才能看见。章节关注语言和行动的落差。|反思的完整性可以观察|口才不能证明改变|持续表现更有参考价值
939 内驱力被描述为无需旁人催促也愿意行动的劲头。作者特别提出社会责任感，解释精神层面的动力来自哪里。|外部催促与主动执行有别|责任感能提供方向|从实际行动观察动力
941 共情他人的处境可能带来真切的心疼。章节由此追问忍让的限度，主张在修行中如实面对自己的感受。|亲历改变对共情的理解|忍耐也有边界|修真重在诚实面对内心
942 明知自己的感情归属，仍可能被另一种强烈情绪牵动。作者开始把问题从识人是否准确移向自身缺少什么。|情绪未必等同爱情|理性判断与感受会分离|追问自己的未满足需要
943 对方把表达喜欢和要求占有分开，用来解释为何自认没有执念。章节留下的问题是这种解释能否消除反复越界。|辨别喜欢与占有|核对说法和过往行为|关注接受者的感受
944 当觉察念头仍无法恢复平静时，作者借助外部视角区分大爱与私欲，观察自己是否期待在关系里得到什么。|看见情绪后仍可能困惑|区分关怀和个人欲求|必要时听取旁观意见
945 发现自己会被某种话术打动后，作者把经历视作认识自身局限的机会，借此辨别无私的关怀和个人利益。|受触动处值得复盘|回避问题难有成长|追问行动使谁受益
946 想还人情和希望有面子都能推动一个人追求成功。书中把这两种动机分开，提醒口头放下和真正释怀有距离。|回报帮助牵涉人情|追求体面牵涉自我评价|改变需要合适的时机
947 一次当下的情绪波动唤起童年无处可去的记忆。作者沿着孤独感回看，理解自己后来为何难以信任别人。|辨认当下的孤独|追溯相似的早期感受|区分旧经历与眼前关系
948 书中以一段个人经历整理成短篇的过程说明，自修可以先从讲清自己的经历开始，分享时也要尊重讲述者。|整理亲身经历|协商公开分享的内容|借他人复盘反观自己
949 把人生经历整理成故事时，反复发生的课题更容易显现。涉及他人的部分也让讲述者面对表达和维护关系的取舍。|寻找重复情境|考虑叙述对他人的影响|选择自己愿意承担的主题
950 一句随口对写作前景作出的判断，说话者已经忘记，听者却记了很久。章节借这种落差提醒人克制断言。|预言可能影响创作信心|说听双方记忆不同|评价前先衡量影响
951 一幅令人不安的画面被转述后，比经济问题更能激起恐惧。章节提醒读者区分现实困难与尚未证实的预感。|经济困境有具体应对路径|模糊图像有多种解释|严重断言会加重心理负担
952 当化解的费用超出对方能力，帮忙的人开始考虑替付。这个念头牵出亏欠感、家庭责任和金钱边界的冲突。|先了解全部成本|分清自愿与亏欠感|考虑共同生活者的利益
953 在讨论调整住宅的过程中，一个含糊的预兆被进一步解释。谈话同时暴露出执行方案还受家庭决定权的限制。|调整住处涉及共同决定|追问模糊说法的具体含义|避免因紧迫感仓促决定
954 面对强烈冲动，故事里的劝告落在先保持理智、减少危险条件，再看口头承诺能否变成实际行动。|情绪激烈时先顾安全|主动远离危险物品|用后续行动检验承诺
955 当感情中的猜疑出现，一方宁愿相信善意，另一方保留疑问。章节展示保护对方的愿望如何影响证据的解释。|善意是解释的起点|怀疑需要事实支持|愿望可能改变判断
956 对深情的解释可以来自个人体验，也可能来自命理推断。作者在惊讶中回看学习不足与轻易下结论的关系。|尊重交谈分寸|辨认解释来自哪一方|承认自己的知识盲区
957 面对命理建议，作者坚持追问能做什么，师父则要求先核对过往。两种立场分别关注改变的可能和判断的依据。|先核实过往经历|预测准确性与改变方法分开看|保留行动空间
958 帮一个习惯走捷径的人迅速脱困，即使眼前有效，也可能强化原来的选择方式。章节由此追问援助的长期后果。|回看困境形成的原因|短期成功会强化选择|帮助也可能延续依赖
959 外援一旦没有达到预期，受助者也可能转而埋怨牵线的人。作者重新衡量贵人的意义和好意带来的后果。|把失败也纳入评估|期待越高越容易失望|帮助前重估长期影响
960 两个人对命理和因果的接受程度不同，也都能选择暂缓介入。章节提示，尊重受助者的决定是帮助的前提。|区分参考与认命|听清对方是否愿意|信息不足时可以暂缓
961 先前分开的爱与欲，在这一章被放回阴阳互根的框架。师父从一体两面的角度追问，单凭爱能否解决所有问题。|爱与欲可以相互依存|观察善意里的个人需要|避免把一个答案用于所有处境
962 一个人看重实用和收入，另一个人看重成长和体验。换到对方的处境后，争论显露出两套不同的价值尺度。|看清各自需求|收入是实用性的一种尺度|换位后再理解分歧
963 从务实者优先考虑生存的立场回看，原来的判断忽略了资源约束。章节提醒，给予建议时要先弄清对方的现实需求。|生存压力影响优先级|好意可能偏离需求|先确认对方能否实施
964 外部帮助只能提供条件，真正的变化仍取决于当事人是否愿意面对问题。作者由此重新评估自己能做的事。|改命的主体是本人|外界支持存在限度|观察改变意愿再投入
965 强拉不愿喝水的牛，双方都可能受伤。书中借这个比喻讨论助人的冲动，提醒人给对方保留拒绝的空间。|善意不能代替意愿|强迫容易引起抵触|留意帮助者自身的代价
966 自认能把别人从困境中救出来，可能已经把自己摆在高处。章节由救这个字反思傲慢与尊重他人选择的关系。|辨认居高临下的姿态|尊重个人因果|把改变的主动权交还本人
967 企业什么都做就难以形成优势，个人也会因应下所有请求而分散精力。作者把拒绝和自身愿景放在一起讨论。|明确最重要的方向|识别与价值观相悖的路|以拒绝保留投入能力
968 自私和无私在不同尺度下可能相互转化。作者借阴阳互根解释为何相同的付出，在不同道路上有不同意义。|先明确观察的尺度|个人利益与共同利益会重叠|避免孤立评价动机
969 看似顺利的八字未必对应理想的人生。作者用好坏可以互转的思路，质疑凭单一标准定义好命的做法。|明确好命的评价标准|命理标签有局限|留意不同阶段的变化
970 人被困在同一处境时，改变处理问题的时间或所在空间可能打开新思路。章节把这两种办法放在一起比较。|识别眼下受限的条件|考虑换一个时间|考虑改变所处环境
971 善于提醒的人可以先肯定对方，再温和给出不同意见。作者由此把注意力从债与欠的判断收回到自己的选择。|表达认同能减少防御|不同意见也能温和说出|找回被忽略的注意力去向
972 无论如何劝说也不能替对方改变，作者把放弃这种控制的愿望称作心死，并重新解释了护助者的意义。|承认能力边界|执着可能来自帮助者|挫折也会促使自己反思
973 反思个人成长时，作者担心收益建立在亲近者的痛苦上。对方自己的回答却让她看到，受益与否不能替人决定。|追问谁承担了代价|向当事人核实感受|重新评估彼此的收获
974 关系里的不舒服未必能完全避免，但能否把感受说清楚会改变双方处理隔阂的方式。章节强调伴侣间的表达能力。|察觉轻微的不舒服|给双方解释的机会|重视长期沟通能力
975 从修身齐家谈到治国平天下，章节把关注范围从逐个帮助他人扩展到整个体系，追问怎样让更多人受益。|先从自身改变开始|观察对身边人的影响|寻找共通的制度或环境因素
976 同一表象可能对应不同原因。作者用车打不着火作比喻，说明贵人的作用也需要具体分析，不能把条件倒推为定论。|一果可能多因|按情境排查不同方向|避免倒置充分必要条件
977 在反复追问还有什么之后，作者发现复盘一直略过一个关键选择，明知对话带有暧昧，自己为何仍愿意继续。|先列出已想到的原因|寻找被忽略的决定|对自己的参与负责
978 为了帮助别人不断退让，可能在不知不觉中丢掉原有底线。章节把能否守住边界视作继续介入的判断条件。|事先明确底线|觉察逐次退让|越界时停止介入
979 想让另一个人按自己的愿望改变，也可能包含贪求。作者借换位思考重新判断，哪些话对方真正愿意听。|辨认自己期待的结果|考虑被劝者的感受|尊重改变的时机
980 追问贪念的来源时，作者把执着、超出能力的期待和傲慢联系起来，也开始看见傲慢背后隐藏的自卑。|检查期待是否超出能力|从傲慢反观脆弱|留意对结果的执着
981 借语言抬高自己可能出于内心虚弱，也可能出于无法容纳不同意见。承认个人短板让谦虚有了具体的含义。|观察如何回应不同意见|同时看见人的长处和局限|谦虚与自卑有别
982 看清人性的局限，既能帮助理解他人，也能用来保护自己的善意。作者把这种理解与轻视他人的缺点区分开。|理解行为背后的限制|清醒地保护自己|以同样尺度反观自身
983 投射会让人误把自己的意愿当成对方的需要。作者借这个心理概念收束整段经历，把修行的问题带回自己。|识别未经核实的假设|区分自己的感受与对方意愿|承认问题才有改变的机会
984 真诚的回报未必是同样的真心，也可能是终于看清双方的差异。书中把获得真实信息也视为一种收获。|先以真心待人|接受回应不对等|从行为辨认关系的实情
986 书中把各方能否共同受益作为判断工作方向的尺度。即使起点是让自己的工作顺利，也可以在本职中落实正道。|列出参与的各方|检查利益能否兼顾|在日常工作中修正动机

"""

NOTES += """
22 章节记录腹泻后尝试烤大蒜的个案，同时提到家属对脱水的担心、休息补水和就医准备。故事不能证明偏方有效。|原书所写为炭烤大蒜|家属注意到乏力和脱水风险|叙述中保留了就医安排
46 作者借短暂静坐时纷纷涌现的念头，讨论平时未察觉的心理活动。标题里的夸张说法不能当作临床判断。|静坐让念头更容易被注意|意识到的念头只是一部分|观察思绪能否自主停下
52 作者把眼下纹路的传统解释和曾子啮指痛心的故事放在一起，借两种不同的取象方式讨论亲子间的关联。|眼下被称为子息宫|阴德宫是书中另一称呼|啮指故事用来比喻母子连心
72 迁动墓地的原因原来是使用期限届满。这个反转提醒读者，面对陌生地区的风俗和制度，先问清现实条件。|先前推测是家庭变故|案例发生在新加坡|墓地到期解释了迁动需求
85 同住一屋的人出现不同反应，令单凭房屋解释不适的说法遇到疑问。作者选择尊重当事人搬家的意愿。|比较同住人的不同感受|观察房间实际布置|避免替人决定能否忍受
90 作者借考大学需要多门成绩和喝水的反例，解释某个条件能造成影响，并不意味着拥有它就足以改变人生。|区分必要条件和充分条件|风水被比作一门科目|警惕商品包揽一切的承诺
222 腰部象数按不同情境并列，受寒、外伤与旧疾各有记录。原书特别交代如何逐位读数和何时停止。|6000 读六零零零|受寒腰痛例有 60·70·40|头、心、胃不适立即停止
228 胃痛、呃逆、腹胀与腹泻在这一组分开记载。相同症状下也会出现不同数字，查阅时应连同原有描述一起看。|胃痛腹胀例为 40·70|烧心例为 7200|打嗝不止例为 260·530
244 把头像的九宫位置与住宅同一方位联系起来，是由一套取象方式推到另一套的练习。书中人物也承认这只是推理。|从头像的局部位置起步|对照居家方位|仍需核对实际住宅情况
254 本篇虽以眼头心为题，也收了多种其他反馈。速查表选取头晕、用眼疲劳与情绪相关条目，并保留前导零。|看书疲劳例为 60·50|双目干涩例为 300·030|暴躁易怒例为 600·040
274 面对工作的不确定，反复追问怎么办只会放大紧张。作者重新估量最坏结果，发现自己仍有长期目标和选择权。|先说清担心的结果|检视自己是否真怕它发生|回到长期职业计划
304 作者用艮八宫解释皮肤敏感时，分别讨论了住处方位与个人命宫。原文同时承认，住宅该处的状况尚未查清。|艮八在书中对应脾胃|红色物品和电器被归为火|命宫推演不能代替现场核实
332 观察禅院时，作者带着不同门派如何看待风水的疑问，将实际的开门朝向和心中预设的常见格局作了比较。|常见预设是坐北朝南|这座禅院坐西朝东|不同门派对摆设说法有别
494 一物一太极的思路从住宅延伸到字画。章中既看画面内部的穿宫关系，也看画挂到房间之后和方位的配合。|画面可以单独划分宫位|艮8与巽4在八星中配绝命|摆放时另看所在宫位五行
609 作者把收取报酬和修行的方向分开讨论。若只忙着用修行的名义评判外人，便忽略了自己应该反省的部分。|收费本身不能判断心念|警惕借修行挑剔别人|回看自己的动机
664 书中把心存疑虑时是否参与法事作为例子，提醒人衡量外力和自身状态的关系，别因错过一次活动持续不安。|法事被归为外力|有疑虑时作者不建议参与|错过之后仍可自修
778 免费看八字可能成为收集个人信息、推销课程和高价摆件的入口。书中还描述了学员因害怕报复而放弃维权。|留意免费服务索取的资料|分开评估课程与商品价值|警惕以恐惧阻止质疑
801 性情疗法第一篇把抢话、闷气和冷漠列为反省对象。这里整理的是作者观察情绪的角度，不能用来推断疾病原因。|观察打断别人讲话的习惯|识别压住不说的怒气|留意待人冷淡的时刻
802 第二篇把情绪比作根，把外在表现比作枝叶。作者借这个比喻把自省落到家庭分工、待人接物等日常行为上。|辨别怨恨与烦恼|回顾自己承担的责任|从日常相处观察改变
803 第三篇延续按身体部位列举性情的写法。可供反思的主题包括逞强、激动与积怨，不能反过来用病名评判人。|第43条谈恨意难解|第44条提到逞能和发怒|第45条关注激动与嗔心
804 第四篇在颈、腰、背等条目中反复提到较劲与硬撑。作为情绪记录可关注关系里的压力，不能把疼痛归罪于个人。|第90条谈不服气|第91条谈夫妻间的压力|第93条提到硬撑和闷气
828 给头像加一句诗的练习，揭示了裁剪和文字位置都会改变原来的构图。书中用同一张图对照裁剪前后的宫位。|先看文字与图案是否协调|裁剪可能把14改成48|替换诗句时保留原有位置
885 作者把向外求助比作请人办事，用人际交往中的分寸解释敬意。形式上的跪拜不能抵消内心对对方的命令。|把所求换成日常请求|考虑关系是否允许这样开口|辨别恭敬与索取
890 一句本意善良的提醒也可能让新读者害怕。作者对照警告和鼓励两种措辞，说明如何把重点放在可改善的结果上。|避免用出事吓人|具体说明何时再做决定|建议里保留对方的可能性
893 好奇心不断被外界牵走，留给自己的注意力就会减少。作者把问心当作重新检查精力去向和学习动机的方式。|注意力被视作生命力|追踪好奇心的去向|把术放在工具的位置
"""


def edited_notes():
    result = {}
    for row in NOTES.strip().splitlines():
        if row:
            number, note = row.split(' ', 1)
            summary, *points = note.split('|')
            result[int(number)] = (summary, [p + '。' for p in points])
    return result


def infer_difficulty(series, category, action_steps):
    if series == 'dao' or category == 'dao-mindset':
        return '进阶心法'
    if series == 'fanwai' and category == 'psychology-cultivation':
        return '进阶心法'
    if action_steps or series == 'shu' or category in (
        'xiangshu-daoyi',
        'qigong-energy',
        'digital-avatar',
        'face-wuxing',
    ):
        return '日常实操'
    return '入门认知'


def clean_display_sentence(text):
    text = NOISE.sub('', text)
    text = re.sub(r'\s+', ' ', text).strip()
    return text


def fallback_sentences(lines, title):
    """Backup extractor for short/narrative chapters with few high-scoring declarative sentences."""
    out = []
    seen = []
    for raw in lines:
        line = re.sub(r'[（(][^（）()\n]*[）)]', '', raw)
        line = clean_display_sentence(line)
        if not line:
            continue
        for part in re.split(r'(?<=[。！？；])', line):
            p = part.strip(' “”‘’。！；')
            if not (10 <= len(p) <= 84):
                continue
            if re.search(
                r'shuhaige|ixdzs|爱下电子书|本小章还未完|小主|评论|见图|下图|点我头像|进群|公众号|橱窗|抖音|\?\?|不用吃药|停药|治好|治愈|痊愈|速效|百分百',
                p,
                re.I,
            ):
                continue
            if re.search(r'[“”]|[?？…~～@]|[a-zA-Z]{4,}', p):
                continue
            if re.search(r'说道|问道|答道|笑道|点头|摇头|哈哈|呵呵', p):
                continue
            cand = p + '。'
            grams = tokens(cand)
            if grams and all(len(grams & old) < 0.65 * min(len(grams), len(old)) for old in seen):
                out.append(cand)
                seen.append(grams)
            if len(out) >= 6:
                return out
    if not out:
        out.append(f'本节围绕「{title}」展开讨论与案例复盘，适合结合上下文体会作者的实践视角。')
    return out


def build_entry(chapter_idx, label, title, series, lines, notes_map):
    text = '\n'.join(lines)
    word_count = sum(len(x) for x in lines)
    category, tags = classify(title, text, series)
    pool = ranked(lines, title, tags)
    if len(pool) < 5:
        for fb in fallback_sentences(lines, title):
            if fb not in pool:
                pool.append(fb)

    if series == 'story':
        # Only display contiguous source text. Preserve punctuation and source order.
        excerpts = []
        for candidate in pool + lines:
            phrase = candidate.rstrip('。')
            start = text.find(phrase)
            if start < 0 or not 12 <= len(phrase) <= 92 or any(
                phrase in old or old in phrase for _, old in excerpts
            ):
                continue
            end = start + len(phrase)
            if text[end:end+1] in ('。', '！', '？', '；'):
                phrase = text[start:end+1]
            excerpts.append((start, phrase))
            if len(excerpts) == 4:
                break
        if len(excerpts) != 4:
            raise ValueError(f'摘录不足 {label} {title}')
        summary = excerpts.pop(0)[1]
        return dict(id=f'gm-{chapter_idx:04d}', chapterIndex=chapter_idx,
                    chapterLabel=label, title=title, series=series, seriesLabel=SERIES[series],
                    category=category, tags=tags, difficulty='入门认知', summary=summary,
                    keyPoints=[v for _, v in sorted(excerpts)], actionSteps=[], warnings=[],
                    quotes=[], wordCount=word_count)

    action_steps = []
    for p in pool:
        if ACTION.search(p) and 14 <= len(p) <= 90 and not re.search(r'如下。?$', p):
            action_steps.append(p)
        if len(action_steps) >= 4:
            break

    warnings = []
    for p in pool:
        if CAUTION.search(p) and 14 <= len(p) <= 90 and p not in action_steps:
            warnings.append(p)
        if len(warnings) >= 3:
            break

    used_special = set(action_steps) | set(warnings)
    non_special_pool = [p for p in pool if p not in used_special]

    manual = notes_map.get(chapter_idx)
    if manual:
        summary, manual_points = manual
        key_points = list(manual_points)
        for p in non_special_pool + pool:
            if len(key_points) >= 5:
                break
            if p in key_points:
                continue
            g = tokens(p)
            if all(len(g & tokens(ex)) < 0.55 * max(1, min(len(g), len(tokens(ex)))) for ex in key_points):
                key_points.append(p)
    else:
        key_points = list(non_special_pool[:5])
        if len(key_points) < 3:
            for p in pool:
                if p not in key_points:
                    key_points.append(p)
                if len(key_points) >= 4:
                    break
        if len(key_points) >= 2:
            summary = f'{key_points[0]}{key_points[1]}'
            if len(summary) > 130:
                summary = key_points[0]
        elif key_points:
            summary = key_points[0]
        else:
            summary = f'本节围绕「{title}」梳理核心认知与日常应用线索。'

    if len(key_points) < 3:
        raise ValueError(f'要点不足 {label} {title}')

    quotes = []
    for p in non_special_pool + pool:
        if 12 <= len(p) <= 36 and (CONCEPT.search(p) or LOGIC.search(p)) and not ACTION.search(p):
            q = p.rstrip('。')
            if q not in quotes:
                quotes.append(q)
        if len(quotes) >= 2:
            break

    return dict(
        id=f'gm-{chapter_idx:04d}',
        chapterIndex=chapter_idx,
        chapterLabel=label,
        title=title,
        series=series,
        seriesLabel=SERIES[series],
        category=category,
        tags=tags,
        difficulty=infer_difficulty(series, category, action_steps),
        summary=summary,
        keyPoints=key_points[:6],
        actionSteps=action_steps,
        warnings=warnings,
        quotes=quotes,
        wordCount=word_count,
    )


def load_readings(rows):
    readings = {}
    for line in Path(__file__).with_name('gaiming_readings.txt').read_text(encoding='utf-8').splitlines():
        header, category, tags, summary, *points = line.split('|')
        number, title = header.split(' ', 1)
        idx = int(number)
        if not 1 <= idx <= len(rows) or idx in readings or rows[idx-1][1] != title:
            raise ValueError(header)
        sections = []
        for point in points:
            paragraph, anchor, explanation = point.split(' ', 2)
            n = int(paragraph)
            lines = rows[idx-1][3]
            if not 1 <= n <= len(lines) or anchor not in lines[n-1]:
                raise ValueError(f'{header} 第{n}段未找到 {anchor}')
            sections.append(f'第{n}段起 · {explanation}')
        readings[idx] = dict(reviewed=True, category=category, tags=tags.split(),
                             summary=summary, keyPoints=sections, actionSteps=[], warnings=[],
                             quotes=[], difficulty='入门认知')
    return readings


def build_dataset(input_path: Path):
    raw_text = input_path.read_bytes().decode('gb18030', errors='replace')
    rows = chapters(raw_text)
    if not rows:
        raise RuntimeError('未从源文本中切分出任何章节')

    readings = load_readings(rows)
    notes_map = edited_notes()
    qrefs = quick_refs(rows)

    entries = []
    chapter_index = []
    cat_counts = Counter()
    series_counts = Counter()

    for idx, (label, title, series, lines) in enumerate(rows, start=1):
        word_count = sum(len(x) for x in lines)
        section_group = (
            '番外'
            if series == 'fanwai' or label.startswith('番外')
            else '篇外'
            if series == 'pianwai'
            else '正文'
        )
        series = series or 'story'
        if idx in readings:
            entry = dict(id=f'gm-{idx:04d}', chapterIndex=idx, chapterLabel=label, title=title,
                         wordCount=word_count, series=series, seriesLabel='精读 · ' + SERIES[series].split(' · ')[0],
                         **readings[idx])
        else:
            entry = build_entry(idx, label, title, series, lines, notes_map)
        entries.append(entry)
        cat_counts[entry['category']] += 1
        series_counts[series] += 1
        chapter_index.append(
            dict(
                chapterIndex=idx,
                chapterLabel=label,
                title=title,
                sectionGroup=section_group,
                curated=True,
                entryId=entry['id'],
                category=entry['category'],
                tags=entry['tags'],
                wordCount=word_count,
            )
        )

    categories = [
        dict(
            key=k,
            label=v[0],
            shortLabel=v[1],
            description=v[3],
            accent=v[2],
            entryCount=cat_counts[k],
        )
        for k, v in TOPICS.items()
    ]

    source_hash = hashlib.sha256(raw_text.encode('utf-8')).hexdigest()[:12]

    return dict(
        meta=dict(
            bookTitle='改命记实录',
            aliasTitle='天眼风水师 / 改命实录',
            author='道之光',
            generatedAt=datetime.now(timezone.utc).isoformat(timespec='seconds'),
            sourceEdition=f'本地电子书版 (GB18030 · sha256:{source_hash})',
            totalChaptersInBook=len(rows),
            curatedEntryCount=len(entries),
            seriesCounts={k: series_counts[k] for k in SERIES},
            sourceSha256=hashlib.sha256(input_path.read_bytes()).hexdigest(),
            reviewedCount=len(readings),
            scopeNote=(
                (
                    f'本地版本共 {len(rows)} 篇，已全部逐章精读完成（{len(readings)}/{len(rows)} 篇）。'
                    '精读卡按去除空行和广告后的正文段落编号。'
                )
                if len(readings) >= len(rows)
                else (
                    f'本地版本共 {len(rows)} 篇，已逐章精读 {len(readings)} 篇。精读卡按去除空行和广告后的正文段落编号。'
                    '其余卡片包含自动选句和分类，请结合原文核对。'
                )
            ) + '书中观点和个案仅供阅读，不作为诊疗建议。',
        ),
        categories=categories,
        quickRefs=qrefs,
        entries=entries,
        chapterIndex=chapter_index,
    )


def main():
    parser = argparse.ArgumentParser(description='Extract structured knowledge base from 改命记实录.txt')
    parser.add_argument('--input', type=Path, default=INPUT, help='Source GB18030 text path')
    parser.add_argument('--output', type=Path, default=OUTPUT, help='Output JSON path')
    args = parser.parse_args()

    dataset = build_dataset(args.input)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(dataset, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    size_kb = args.output.stat().st_size / 1024
    print(f'Generated {args.output} ({size_kb:.1f} KB)')
    print(f"Total chapters: {dataset['meta']['totalChaptersInBook']}, Curated entries: {dataset['meta']['curatedEntryCount']}")
    print('Series counts:', dataset['meta']['seriesCounts'])
    print('Category counts:', {c['key']: c['entryCount'] for c in dataset['categories']})
    print('QuickRef recipes:', len(dataset['quickRefs']['xiangshu']['recipes']),
          'Baxing stars:', len(dataset['quickRefs']['baxing']['stars']),
          'Gongfa:', len(dataset['quickRefs']['gongfa']))


if __name__ == '__main__':
    main()


