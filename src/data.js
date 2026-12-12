export const heroes = [
  {
    id: 'ace',
    name: '飞翎',
    en: 'KESTREL',
    role: '突击',
    icon: 'strike',
    color: '#ff9525',
    line: '迎着风，才飞得更快。',
    bio: '浮空港的特快信使。用短距跃迁切入侧翼，在敌人集结时引爆电弧。',
    hp: 220,
    speed: 7.8,
    ammo: 32,
    interval: 0.102,
    power: 17,
    reload: 1.24,
    skills: [
      ['pulse', '流光脉冲', '高速连续发射能量束，适合中距离交锋。'],
      ['dash', '掠风', '沿移动方向突进，短时间内免疫伤害。', 5],
      ['nova', '聚能星爆', '向准星处释放电弧，对落点周围 5 米造成伤害。', 8],
      ['wings', '超频飞行', '持续 7 秒，射速与移动速度提升，能量无限。']
    ]
  },
  {
    id: 'titan',
    name: '磐岳',
    en: 'ATLAS',
    role: '重装',
    icon: 'shield',
    color: '#ffca40',
    line: '站在我的身后。',
    bio: '远航队的守护者。用重型装甲稳住阵线，在据点内击退对手。',
    hp: 385,
    speed: 5.9,
    ammo: 14,
    interval: 0.32,
    power: 42,
    reload: 1.7,
    skills: [
      ['pulse', '重力脉冲', '发射高伤害的重型能量束。'],
      ['shield', '棱镜装甲', '开启 4 秒护盾，吸收 200 点伤害。', 10],
      ['shock', '震荡波', '震退周围 7 米内的敌人并造成 90 点伤害。', 8],
      ['fort', '不落堡垒', '为自己和 12 米内友方提供 250 点护盾，持续 8 秒。']
    ]
  },
  {
    id: 'bloom',
    name: '青禾',
    en: 'FLORA',
    role: '支援',
    icon: 'heal',
    color: '#45f7c7',
    line: '我能听见光的声音。',
    bio: '与仿生精灵共生的研究员。向队友发射光束恢复生命，以群体治疗扭转战局。',
    hp: 200,
    speed: 7.2,
    ammo: 24,
    interval: 0.155,
    power: 21,
    reload: 1.32,
    skills: [
      ['pulse', '双生光线', '命中队友恢复 32 点生命，命中敌人造成伤害。'],
      ['leap', '风铃跃', '向移动方向轻盈跃起，恢复自身 50 点生命。', 6],
      ['heal', '新芽', '恢复自己与 9 米内所有友方 100 点生命。', 9],
      ['flower', '繁花领域', '持续 8 秒，每秒为自己和 12 米内友方恢复 75 点生命。']
    ]
  },
  {
    id: 'luna',
    name: '弦月',
    en: 'LUNA',
    role: '突击',
    icon: 'strike',
    color: '#d169ff',
    line: '月光会替我记住你。',
    bio: '观星台的巡夜人。把握远距离命中的节奏，用月印标记敌人，为队友开辟进攻时机。',
    hp: 195,
    speed: 7.1,
    ammo: 8,
    interval: 0.64,
    power: 89,
    reload: 1.38,
    skills: [
      ['target', '新月弧', '按住持续蓄能并自动发射高伤害的光矢，瞄准时视野更集中。'],
      ['leap', '踏影', '向后方腾跃，短暂免疫伤害。', 6],
      ['mark', '月印', '标记落点周围 5 米的敌人，使其受到的伤害提高 30%，持续 4 秒。', 9],
      ['nova', '流星雨', '在目标区域召唤五轮星雨，每轮对 6 米内敌人造成 58 点伤害。']
    ]
  },
  {
    id: 'rime',
    name: '凛冬',
    en: 'RIME',
    role: '重装',
    icon: 'shield',
    color: '#65ceff',
    line: '风雪之中，跟紧我。',
    bio: '极地搜救队的机械白熊。冰霜能流限制敌人移动，冰壳使他能在前线恢复生命。',
    hp: 410,
    speed: 5.7,
    ammo: 55,
    interval: 0.09,
    power: 13,
    reload: 1.72,
    skills: [
      ['snow', '极寒流', '喷射射程 15 米的冰晶能流，持续减速敌人。'],
      ['shield', '冰壳', '凝固 2 秒，免疫伤害并恢复 160 点生命，期间无法行动。', 11],
      ['snow', '霜裂', '冻结落点 4 米内的敌人 1.2 秒并造成 45 点伤害。', 9],
      ['shock', '极地风暴', '冻结自身周围 9 米内的敌人 2.3 秒，造成 110 点伤害。']
    ]
  },
  {
    id: 'sonic',
    name: '鸣律',
    en: 'TEMPO',
    role: '支援',
    icon: 'heal',
    color: '#ff4d9c',
    line: '全员就位，跟上节拍！',
    bio: '巡演途中的音波工程师。用节拍推动整支队伍前进，把倒下的伙伴重新带回战场。',
    hp: 215,
    speed: 7.4,
    ammo: 21,
    interval: 0.224,
    power: 26,
    reload: 1.43,
    skills: [
      ['music', '律动音波', '命中敌人后，为自己和 8 米内的队友恢复 9 点生命。'],
      ['dash', '变速节拍', '提升自身与 10 米内友方 40% 移速，持续 4 秒。', 10],
      ['heal', '和弦', '为自身及 18 米内生命比例最低的一名队友恢复 115 点生命。', 8],
      ['heart', '返场', '在身边复活 16 米内所有阵亡队友，并为周围存活友方恢复 150 点生命。']
    ]
  }
]
export const maps = [
  { id: 'vista', name: '浮空港', en: 'AEROPORT', desc: '侧翼坡道 · 临海广场' },
  { id: 'night', name: '极光站', en: 'AURORA', desc: '高台跳板 · 极夜雪原' },
  { id: 'solaris', name: '赤砂城', en: 'SOLARIS', desc: '峡谷侧道 · 落日高城' }
]
export const levels = ['休闲', '标准', '精英']
export const controls = [
  ['W A S D', '移动'],
  ['空格', '跳跃'],
  ['鼠标左键', '主攻击 / 治疗'],
  ['鼠标右键', '聚焦瞄准'],
  ['R', '补充能量'],
  ['Shift', '技能一'],
  ['E', '技能二'],
  ['Q', '终极技能'],
  ['Tab', '查看计分板'],
  ['H', '切换英雄'],
  ['Esc', '打开菜单'],
  ['F', '全屏显示']
]
export const botNames = ['云帆', '北斗', '初夏', '星尘', '赤焰', '暮雨']
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
export const timeText = n =>
  String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(Math.floor(n % 60)).padStart(2, '0')
export const modes = ['据点争夺', '核心推进']
export const ruleText = [
  '与两名队友占领 A 点，率先达到 100% 或时间结束时进度领先的队伍获胜。',
  '靠近核心将它推向对方基地。双方都在时停止推进。率先推到终点或时间结束时推进纪录更远的队伍获胜。'
]
