// Unit tests for citation correction. Run: node tests/citations.test.mjs
// Inputs and outputs use *asterisks* for italic text. null means "leave unchanged".
import {correctNotes} from '../src/citations.js'

const styles={
  lic:{place:'omit',ibid:'replace',han:'remove',shorten:true,translate:false},
  hjas:{place:'omit',ibid:'replace',han:'keep',shorten:true,translate:false},
  tp:{place:'keep',ibid:'keep',han:'keep',shorten:true,translate:false},
  tcc:{place:'omit',ibid:'replace',han:'remove',shorten:true,translate:true},
  jch:{place:'keep',ibid:'replace',han:'journal',shorten:true,translate:false}
}
function parseMarkup(s){
  let text='',italic=[],on=false
  for(const ch of s){if(ch==='*'){on=!on;continue}text+=ch;for(let k=0;k<ch.length;k++)italic.push(on)}
  return {text,italic}
}
const markup=spans=>spans.map(p=>p.i?'*'+p.t+'*':p.t).join('')
let failed=0,passed=0
function run(name,style,cases,expectReport){
  const notes=cases.map(([input])=>({paragraphs:[parseMarkup(input)]}))
  const {notes:out,report}=correctNotes(notes,styles[style])
  cases.forEach(([input,want],k)=>{
    const got=out[k].paragraphs[0]?markup(out[k].paragraphs[0]):null
    if(got===want){passed++;return}
    failed++
    console.log(`\n✗ ${name} note ${k+1} (${style})\n  in:   ${input}\n  want: ${want}\n  got:  ${got}`)
  })
  if(expectReport)for(const [k,v] of Object.entries(expectReport)){
    const got=JSON.stringify(report[k]),want=JSON.stringify(v)
    if(got===want)passed++
    else{failed++;console.log(`\n✗ ${name} report.${k}: want ${want}, got ${got}`)}
  }
}

run('sample manuscript','lic',[
  ['For the earlier history of Huizhou merchants, see Joseph P. McDermott, *The Making of a New Rural Order in South China*, vol. 2 (Cambridge University Press, 2020).',null],
  ['Timothy Brook, "The Confusions of Pleasure: Commerce and Culture in Ming China", Berkeley: University of California Press, 1998, pp. 45–47.',
   'Timothy Brook, *The Confusions of Pleasure: Commerce and Culture in Ming China* (University of California Press, 1998), 45–47.'],
  ['Ibid., p. 52.','Brook, *Confusions of Pleasure*, 52.'],
  ['Kenneth Pomeranz, "Water to Iron, Widows to Warlords: The Handan Rain Shrine in Modern Chinese History", Late Imperial China, vol. 12, no. 1 (1991), pp. 62-99.',
   'Kenneth Pomeranz, “Water to Iron, Widows to Warlords: The Handan Rain Shrine in Modern Chinese History,” *Late Imperial China* 12, no. 1 (1991): 62–99.'],
  ['Fu Yiling 傅衣凌, *Ming Qing shidai shangren ji shangye ziben* 明清時代商人及商業資本 (Beijing: Renmin chubanshe, 1956), 23.',
   'Fu Yiling, *Ming Qing shidai shangren ji shangye ziben* (Renmin chubanshe, 1956), 23.'],
  ['Timothy Brook, *The Confusions of Pleasure: Commerce and Culture in Ming China* (Berkeley: University of California Press, 1998), 112.',
   'Brook, *Confusions of Pleasure*, 112.'],
  ['Ibid.','Brook, *Confusions of Pleasure*, 112.'],
  ['See Brook, *Confusions of Pleasure*, 60; and Pomeranz, "Water to Iron," 70.','See Brook, *Confusions of Pleasure*, 60; and Pomeranz, “Water to Iron,” 70.'],
  ['Pomeranz, op. cit., 75.','Pomeranz, “Water to Iron, Widows to Warlords,” 75.'],
  ['Kenneth Pomeranz, “Water to Iron, Widows to Warlords: The Handan Rain Shrine in Modern Chinese History,” *Late Imperial China* 12, no. 1 (1991): 80.',
   'Pomeranz, “Water to Iron, Widows to Warlords,” 80.'],
  ['Brook, Timothy. *The Confusions of Pleasure*. Berkeley: University of California Press, 1998.','Brook, *Confusions of Pleasure*.'],
  ['Waiwubu dang 外务部档, 02-12-013-01-004, First Historical Archives of China, Beijing.','Waiwubu dang, 02-12-013-01-004, First Historical Archives of China, Beijing.'],
  ['Ibid., 5.',null],
  ['On this point I follow the argument of the previous chapter.',null],
  ['Brook 1998, 45.',null],
  ['*Ming shilu*, Shenzong 123:4a.',null],
],{ibid:2,opcit:1,ibidUnresolved:[13],unrecognized:[]})

run('chapters and editors','lic',[
  ['Susan Mann, "Household Handicrafts and State Policy in Qing Times," in *To Achieve Security and Wealth: The Qing Imperial State and the Economy, 1644–1911*, ed. Jane Kate Leonard and John R. Watt (Ithaca, NY: Cornell East Asia Program, 1992), 75–96.',
   'Susan Mann, “Household Handicrafts and State Policy in Qing Times,” in *To Achieve Security and Wealth: The Qing Imperial State and the Economy, 1644–1911*, ed. Jane Kate Leonard and John R. Watt (Cornell East Asia Program, 1992), 75–96.'],
  ['Joseph W. Esherick, "How the Qing Became China," in *Empire to Nation*, ed. Joseph W. Esherick, Hasan Kayalı, and Eric Van Young (Lanham, MD: Rowman & Littlefield, 2006), 229.',
   'Joseph W. Esherick, “How the Qing Became China,” in *Empire to Nation*, ed. Joseph W. Esherick, Hasan Kayalı, and Eric Van Young (Rowman & Littlefield, 2006), 229.'],
  ['Brook, Timothy, and Gregory Blue, eds. *China and Historical Capitalism*. Cambridge: Cambridge University Press, 1999.',
   'Timothy Brook and Gregory Blue, eds., *China and Historical Capitalism* (Cambridge University Press, 1999).'],
  ['Philip A. Kuhn, Soulstealers: The Chinese Sorcery Scare of 1768 (Cambridge, MA: Harvard University Press, 1990), 12.',
   'Philip A. Kuhn, *Soulstealers: The Chinese Sorcery Scare of 1768* (Harvard University Press, 1990), 12.'],
  ['Kuhn, *Soulstealers*, 30.',null],
  ['Mann, "Household Handicrafts," 80.','Mann, “Household Handicrafts,” 80.'],
  ['Esherick, *Empire to Nation*, 12.',null],
],{shortFirst:[7]})

run('Chinese-language works, characters kept','hjas',[
  ['Huang Xiurong 黄秀蓉, “Ming Qing shiqi Wuling diqu dansha kaifa yu zuqun guanxi bianqian kao” 明清时期武陵地区丹砂开发与族群关系变迁考, Xinan minzu daxue xuebao 西南民族大学学报 2016, no. 5: 34–41.',
   'Huang Xiurong 黄秀蓉, “Ming Qing shiqi Wuling diqu dansha kaifa yu zuqun guanxi bianqian kao” 明清时期武陵地区丹砂开发与族群关系变迁考, *Xinan minzu daxue xuebao* 西南民族大学学报, no. 5 (2016): 34–41.'],
  ['Huang, “Ming Qing shiqi Wuling,” 36.',null],
  ['Huang Xiurong, "Ming Qing shiqi Wuling diqu dansha kaifa yu zuqun guanxi bianqian kao," *Xinan minzu daxue xuebao*, no. 5 (2016): 38.',
   'Huang, “Ming Qing shiqi Wuling,” 38.'],
  ['Fu Yiling 傅衣凌, *Ming Qing shidai shangren ji shangye ziben* 明清時代商人及商業資本 [Merchants and commercial capital in the Ming and Qing] (Beijing: Renmin chubanshe, 1956), 23.',
   'Fu Yiling 傅衣凌, *Ming Qing shidai shangren ji shangye ziben* 明清時代商人及商業資本 [Merchants and commercial capital in the Ming and Qing] (Renmin chubanshe, 1956), 23.'],
  ['Tian Wen 田雯, *Qianshu* 黔書, juan 2, 5b.',null],
  ['Tian Wen 田雯, *Qianshu* 黔書, juan 3, 2a.','Tian, *Qianshu*, juan 3, 2a.'],
])

run('Chinese-language works, characters removed','lic',[
  ['Huang Xiurong 黄秀蓉, “Ming Qing shiqi Wuling diqu dansha kaifa yu zuqun guanxi bianqian kao” 明清时期武陵地区丹砂开发与族群关系变迁考, Xinan minzu daxue xuebao 西南民族大学学报 2016, no. 5: 34–41.',
   'Huang Xiurong, “Ming Qing shiqi Wuling diqu dansha kaifa yu zuqun guanxi bianqian kao,” *Xinan minzu daxue xuebao*, no. 5 (2016): 34–41.'],
  ['Huang Xiurong, *Lishi yanjiu* 1985 (3): 12-20.',null],
])

run('journal titles keep characters only for authors and titles','jch',[
  ['Huang Xiurong 黄秀蓉, “Ming Qing shiqi Wuling diqu dansha kaifa yu zuqun guanxi bianqian kao” 明清时期武陵地区丹砂开发与族群关系变迁考, *Xinan minzu daxue xuebao* 西南民族大学学报 2016, no. 5: 34–41.',
   'Huang Xiurong 黄秀蓉, “Ming Qing shiqi Wuling diqu dansha kaifa yu zuqun guanxi bianqian kao” 明清时期武陵地区丹砂开发与族群关系变迁考, *Xinan minzu daxue xuebao*, no. 5 (2016): 34–41.'],
  ['Timothy Brook, *The Confusions of Pleasure* (Berkeley: University of California Press, 1998), 45.',null],
])

run('ibid. kept where the journal allows it','tp',[
  ['Timothy Brook, *The Confusions of Pleasure* (Berkeley: University of California Press, 1998), p. 45.',
   'Timothy Brook, *The Confusions of Pleasure* (Berkeley: University of California Press, 1998), 45.'],
  ['Ibid., p. 52.','Ibid., 52.'],
  ['Ibid.',null],
])

run('translations flagged','tcc',[
  ['Fu Yiling 傅衣凌, *Ming Qing shidai shangren ji shangye ziben* 明清時代商人及商業資本 (Beijing: Renmin chubanshe, 1956), 23.',
   'Fu Yiling, *Ming Qing shidai shangren ji shangye ziben* (Renmin chubanshe, 1956), 23.'],
  ['Ibid., 30.','Fu, *Ming Qing shidai shangren*, 30.'],
],{translation:[1]})

run('articles in other forms','lic',[
  ['Kenneth Pomeranz, *Water to Iron, Widows to Warlords*, *Late Imperial China* 12, no. 1 (1991): 62–99.',
   'Kenneth Pomeranz, “Water to Iron, Widows to Warlords,” *Late Imperial China* 12, no. 1 (1991): 62–99.'],
  ['Pomeranz, Kenneth. "Water to Iron, Widows to Warlords." *Late Imperial China* 12.1 (1991): 62-99.',
   'Pomeranz, “Water to Iron, Widows to Warlords,” 62–99.'],
  ['William T. Rowe, "Water Control and the Qing Political Process," *Modern China* 14, no. 4 (October 1988): 353–87.',
   'William T. Rowe, “Water Control and the Qing Political Process,” *Modern China* 14, no. 4 (October 1988): 353–87.'],
  ['Peter C. Perdue, *China Marches West*, Harvard East Asian Monographs 123 (Cambridge, MA: Belknap Press of Harvard University Press, 2005), 45.',
   'Peter C. Perdue, *China Marches West*, Harvard East Asian Monographs 123 (Belknap Press of Harvard University Press, 2005), 45.'],
  ['Peter C. Perdue, *China Marches West* (2005), 45, who argues that the frontier mattered.',null],
])

run('things that must stay as written','lic',[
  ['This view has been challenged (Brook, *Confusions of Pleasure*, 45).',null],
  ['The term *lijia* refers to the tithing system.',null],
  ['Officials called them "raw" (sheng) barbarians.',null],
  ['Brook, T. (1998). The confusions of pleasure. Berkeley: University of California Press.',null],
  ['Song Yingxing. *Chinese Technology in the Seventeenth Century*. Translated by E-tu Zen Sun and Shiou-chuan Sun. University Park: Pennsylvania State University Press, 1966.',null],
  ['"Memorial on mining in Guizhou," Gongzhong zhupi zouzhe, 04-01-36-0001-002, First Historical Archives of China.',null],
  ['Ho-fung Hung et al., *Title of a Book* (Princeton, NJ: Princeton University Press, 2011), 5.',null],
  ['Rowe, *Hankow*, 45.',null],
],{shortFirst:[8]})

run('more books','lic',[
  ['Prices doubled in 1640. See Timothy Brook, *The Troubled Empire* (Cambridge, MA: Belknap Press, 2010), 240.',
   'Prices doubled in 1640. See Timothy Brook, *The Troubled Empire* (Belknap Press, 2010), 240.'],
  ['Lynn A. Struve, ed., *The Qing Formation in World-Historical Time* (Cambridge, MA: Harvard University Asia Center, 2004), 3.',
   'Lynn A. Struve, ed., *The Qing Formation in World-Historical Time* (Harvard University Asia Center, 2004), 3.'],
  ['Song Yingxing, *T’ien-kung k’ai-wu: Chinese Technology in the Seventeenth Century*, trans. E-tu Zen Sun and Shiou-chuan Sun (University Park: Pennsylvania State University Press, 1966), 12.',
   'Song Yingxing, *T’ien-kung k’ai-wu: Chinese Technology in the Seventeenth Century*, trans. E-tu Zen Sun and Shiou-chuan Sun (Pennsylvania State University Press, 1966), 12.'],
  ['Gu Yanwu 顧炎武, *Tianxia junguo libing shu* 天下郡國利病書 (1662; repr., Shanghai: Shanghai guji chubanshe, 1995), 12.',
   'Gu Yanwu, *Tianxia junguo libing shu* (1662; repr., Shanghai: Shanghai guji chubanshe, 1995), 12.'],
  ['Joseph P. McDermott, *The Making of a New Rural Order in South China* (Cambridge University Press, 2013), 1:45.',null],
  ['Brook, *Troubled Empire*, 60; Kenneth Pomeranz, *The Great Divergence* (Princeton, NJ: Princeton University Press, 2000), 12.',
   'Brook, *Troubled Empire*, 60; Kenneth Pomeranz, *The Great Divergence* (Princeton University Press, 2000), 12.'],
  ['Wang Yeh-chien, *Land Taxation in Imperial China, 1750–1911* (Cambridge, MA: Harvard University Press, 1973), 45.',
   'Wang Yeh-chien, *Land Taxation in Imperial China, 1750–1911* (Harvard University Press, 1973), 45.'],
  ['Wang, *Land Taxation in Imperial China*, 50.',null],
  ['Kishimoto Mio 岸本美緒, *Shindai Chūgoku no bukka to keizai hendō* 清代中国の物価と経済変動 (Tokyo: Kenbun shuppan, 1997), 12.',
   'Kishimoto Mio, *Shindai Chūgoku no bukka to keizai hendō* (Kenbun shuppan, 1997), 12.'],
  ['Kishimoto Mio 岸本美緒, *Shindai Chūgoku no bukka to keizai hendō* 清代中国の物価と経済変動 (Tokyo: Kenbun shuppan, 1997), 30.',
   'Kishimoto, *Shindai Chūgoku no bukka to keizai hendō*, 30.'],
])

run('archives and premodern sources, characters removed','lic',[
  ['Memorial of Zhang Zhidong 張之洞, GX 24.5.12, Junjichu lufu zouzhe 軍機處錄副奏摺, 03-5612-031, First Historical Archives, Beijing.',
   'Memorial of Zhang Zhidong, GX 24.5.12, Junjichu lufu zouzhe, 03-5612-031, First Historical Archives, Beijing.'],
  ['Shanghai Municipal Archives (SMA), Q1-6-30.',null],
  ['Ibid.',null],
  ['*Ming shilu* 明實錄, Shenzong 123:4a.','*Ming shilu*, Shenzong 123:4a.'],
  ['*Song shi* 宋史 (Beijing: Zhonghua shuju, 1977), 173.4156.','*Song shi* (Zhonghua shuju, 1977), 173.4156.'],
  ['Ibid., 173.4160.','*Song shi*, 173.4160.'],
  ['Huang Liuhong 黃六鴻, *Fuhui quanshu* 福惠全書 (1694; repr., Tokyo: Kyūko shoin, 1973), 3.12a.','Huang Liuhong, *Fuhui quanshu* (1694; repr., Tokyo: Kyūko shoin, 1973), 3.12a.'],
  ['Baxian dang\'an 巴縣檔案 6-1-1043, Sichuan Provincial Archives, Chengdu.','Baxian dang\'an 6-1-1043, Sichuan Provincial Archives, Chengdu.'],
],{unrecognized:[],ibidUnresolved:[3]})

run('archives and premodern sources, characters kept','hjas',[
  ['Memorial of Zhang Zhidong 張之洞, GX 24.5.12, Junjichu lufu zouzhe 軍機處錄副奏摺, 03-5612-031, First Historical Archives, Beijing.',null],
  ['*Ming shilu* 明實錄, Shenzong 123:4a.',null],
  ['*Song shi* 宋史 (Beijing: Zhonghua shuju, 1977), 173.4156.','*Song shi* 宋史 (Zhonghua shuju, 1977), 173.4156.'],
],{unrecognized:[]})

run('characters in journal titles','jch',[
  ['Wang Yejian 王業鍵, “Qingdai liangjia de changqi biandong” 清代糧價的長期變動, *Jingji yanjiu* 經濟研究 1981, no. 1: 12–20.','Wang Yejian 王業鍵, “Qingdai liangjia de changqi biandong” 清代糧價的長期變動, *Jingji yanjiu*, no. 1 (1981): 12–20.'],
])

console.log(`\n${passed} passed, ${failed} failed`)
if(failed)process.exit(1)
