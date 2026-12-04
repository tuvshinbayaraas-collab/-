// Ready word packs: the words an 11th grader should know, in 50-word themes («Бэлэн үгс» on /english). A student
// adds them to their own notes; the teacher adds them as class lists, or gives them to students (lib/english).
// Kept apart from the page and read only when the packs are opened (about 70 KB).

export interface Pack {
  id: string;
  title: string;
  /** `en|mn|example` a line. */
  words: string;
}

export const GRADE = '11-р анги';

export const PACKS: Pack[] = [
  {
    id: 'people',
    title: 'Хүн, зан чанар',
    words: `honest|шударга|He is honest and always tells the truth.
kind|сайхан сэтгэлтэй|It was kind of you to help me.
generous|өгөөмөр|My grandmother is very generous.
selfish|хувиа хичээсэн|Don't be selfish, share your snacks.
confident|өөртөө итгэлтэй|She felt confident before the exam.
shy|ичимхий|The shy boy rarely speaks in class.
tolerant|хүлээцтэй|She is tolerant of other people's opinions.
lazy|залхуу|I was too lazy to clean my room.
hard-working|хичээнгүй|Hard-working students usually succeed.
reliable|найдвартай|You can trust him because he is reliable.
responsible|хариуцлагатай|She is responsible for the class money.
polite|эелдэг, соёлтой|It is polite to say thank you.
rude|бүдүүлэг|It was rude to interrupt the teacher.
brave|зоригтой|The brave firefighter saved the child.
curious|сониуч|Curious students ask many questions.
creative|бүтээлч|He is creative and loves drawing.
ambitious|зорилго өндөртэй|She is ambitious and wants to be a doctor.
calm|тайван|Stay calm during the test.
cheerful|хөгжилтэй, баясгалантай|Our cheerful neighbour always smiles.
stubborn|зөрүүд|My little brother is very stubborn.
sensible|ухаалаг, бодолтой|That was a sensible decision.
sensitive|мэдрэмтгий, эмзэг|She is sensitive to criticism.
talkative|яриасаг|Talkative students sometimes disturb the class.
outgoing|нийтэч|Outgoing people make friends easily.
modest|даруу|He is modest about his success.
loyal|үнэнч|A loyal friend stays with you in hard times.
jealous|атаархсан|She was jealous of her sister's new phone.
clever|ухаантай|That's a clever idea.
wise|мэргэн|My grandfather is a wise man.
friendly|найрсаг|The new students are very friendly.
helpful|тусархуу, тустай|The librarian was very helpful.
careful|болгоомжтой|Be careful when you cross the road.
careless|хайхрамжгүй|He made a careless mistake.
independent|бие даасан|Teenagers want to be independent.
mature|төлөвшсөн|She is very mature for her age.
personality|зан чанар|She has a strong personality.
character|зан төлөв; дүр|He has a good character.
appearance|гадаад төрх|Don't judge people by their appearance.
tall|өндөр|My brother is tall and thin.
slim|гоолиг, туранхай|She is slim and athletic.
overweight|илүүдэл жинтэй|Eating too much fast food can make you overweight.
curly|буржгар|She has long curly hair.
handsome|царайлаг|The actor is very handsome.
attractive|татах сэтгэл төрүүлэм|The city has many attractive parks.
beard|сахал|My uncle has a long beard.
middle-aged|дунд насны|A middle-aged man opened the door.
elderly|өндөр настай|We help elderly people in our district.
look like|адилхан харагдах|You look like your father.
get on with|эвтэй байх|I get on well with my classmates.
behave|биеэ авч явах|The children behaved well at the party.`,
  },
  {
    id: 'family',
    title: 'Гэр бүл, харилцаа',
    words: `relative|хамаатан|All our relatives came to the wedding.
parents|эцэг эх|My parents work at a hospital.
sibling|ах эгч дүү|I have three siblings.
twin|ихэр|She has a twin brother.
cousin|үеэл|My cousin lives in Darkhan.
nephew|ач хүү (ах дүүгийн)|My nephew is five years old.
niece|ач охин (ах дүүгийн)|My niece likes to draw.
grandparents|өвөө эмээ|I spend summer with my grandparents.
husband|нөхөр|Her husband is a driver.
wife|эхнэр|His wife is a teacher.
married|гэрлэсэн|They have been married for ten years.
single|ганц бие|My aunt is still single.
divorce|гэр бүл цуцлах|Her parents got a divorce last year.
wedding|хурим|The wedding was held in a big hall.
marry|гэрлэх|He wants to marry her next year.
bring up|өсгөж хүмүүжүүлэх|My grandmother brought me up.
grow up|өсч томрох|I grew up in the countryside.
take after|... -тай адил байх|She takes after her mother.
look after|асрах, харж хандах|I look after my little sister after school.
household|өрх, гэрийн|Everyone helps with household chores.
chore|гэрийн ажил|Washing dishes is my daily chore.
upbringing|хүмүүжил|He had a strict upbringing.
generation|үе, үеийнхэн|Three generations live in this house.
relationship|харилцаа|I have a good relationship with my brother.
trust|итгэх; итгэл|Friends should trust each other.
respect|хүндлэх; хүндэтгэл|We respect our elders.
support|дэмжих; дэмжлэг|My family always supports me.
argue|маргах|My brothers argue about small things.
argument|маргаан|They had an argument about money.
apologise|уучлалт гуйх|You should apologise to your friend.
forgive|уучлах|Please forgive me for being late.
quarrel|муудалцах, хэрэлдэх|The neighbours often quarrel.
get married|гэрлэх|My sister got married last summer.
fall in love|дурлах|They fell in love at university.
break up|салах (хос)|They broke up after two years.
close|дотно|We are very close friends.
friendship|нөхөрлөл|Our friendship started in primary school.
childhood|бага нас|I had a happy childhood.
teenager|өсвөр насныхан|Teenagers need enough sleep.
adult|насанд хүрсэн хүн|Adults must pay taxes.
elder|ахмад|Listen to your elders.
only child|ганц хүүхэд|As an only child, I never shared my room.
adopt|үрчлэн авах|They adopted a little girl.
anniversary|ой|It is my parents' wedding anniversary today.
celebrate|тэмдэглэх|We celebrate Tsagaan Sar with our family.
gathering|цугларалт|There was a big family gathering.
duty|үүрэг|It is our duty to help our parents.
care|санаа тавих; анхаарал|Children need love and care.
depend on|найдах, хамаарах|Little children depend on their parents.
encourage|урамшуулах|My mother encouraged me to study English.`,
  },
  {
    id: 'school',
    title: 'Сургууль, боловсрол',
    words: `subject|хичээл (сэдэв)|Maths is my favourite subject.
timetable|хичээлийн хуваарь|Check the timetable for tomorrow.
lesson|хичээл|The English lesson starts at nine.
homework|гэрийн даалгавар|I finished my homework before dinner.
assignment|даалгавар|The assignment is due on Friday.
exam|шалгалт|We have a maths exam next week.
pass|тэнцэх|I hope to pass the entrance exam.
fail|унах, бүтэлгүйтэх|He failed the test because he didn't study.
mark|дүн, оноо|She got a good mark in chemistry.
grade|анги; дүн|I am in the eleventh grade.
revise|давтах|I revise for exams every evening.
memorise|цээжлэх|We memorised the poem.
attend|суух, оролцох|All students must attend the lesson.
absent|тасалсан, ирээгүй|Three students were absent today.
term|улирал (хичээлийн)|The second term begins in January.
semester|семестр|The semester ends in December.
principal|захирал|The principal gave a speech.
classmate|ангийн хүүхэд|My classmates helped me with the project.
uniform|дүрэмт хувцас|We wear a uniform at school.
knowledge|мэдлэг|Reading increases your knowledge.
skill|ур чадвар|Speaking is an important skill.
education|боловсрол|Education is the key to success.
university|их сургууль|My sister studies at a university.
degree|эрдмийн зэрэг|He has a degree in economics.
graduate|төгсөх|I will graduate from school next year.
entrance exam|элсэлтийн шалгалт|The entrance exam is in June.
scholarship|тэтгэлэг|She won a scholarship to study abroad.
apply|өргөдөл гаргах|I want to apply to a foreign university.
lecture|лекц|The lecture lasted two hours.
research|судалгаа; судлах|We did research on air pollution.
project|төсөл|Our group project is about the environment.
presentation|илтгэл|I gave a presentation in English.
discuss|хэлэлцэх|Let's discuss this in groups.
explain|тайлбарлах|Can you explain this rule again?
improve|сайжруулах|I want to improve my English.
progress|ахиц|You have made great progress this year.
mistake|алдаа|Everyone makes mistakes.
correct|зөв; засах|Please correct my mistakes.
library|номын сан|I borrowed a book from the library.
dictionary|толь бичиг|Look up the word in a dictionary.
cheat|хуурах, хуулах|Never cheat in an exam.
concentrate|анхаарлаа төвлөрүүлэх|I can't concentrate when it is noisy.
understand|ойлгох|Do you understand the question?
take notes|тэмдэглэл хөтлөх|Take notes during the lecture.
hand in|хүлээлгэн өгөх|Hand in your essays tomorrow.
compulsory|заавал судлах|English is a compulsory subject.
optional|сонгон|Art is optional in high school.
curriculum|сургалтын хөтөлбөр|The curriculum includes two foreign languages.
certificate|гэрчилгээ|I got a certificate for the course.
achieve|хүрэх, амжилт гаргах|You can achieve your goals with hard work.`,
  },
  {
    id: 'linking',
    title: 'Холбох үг (зохион бичлэгт)',
    words: `firstly|нэгдүгээрт|Firstly, I want to talk about my school.
secondly|хоёрдугаарт|Secondly, sport keeps us healthy.
finally|эцэст нь|Finally, we should help each other.
moreover|түүнээс гадна|Moreover, it is cheap.
furthermore|цаашилбал, үүнээс гадна|Furthermore, the city is safe.
in addition|нэмж хэлэхэд|In addition, I like reading.
also|бас|I also play the guitar.
however|гэсэн хэдий ч|However, not everyone agrees.
although|хэдийгээр ... ч|Although it was cold, we went out.
despite|үл харгалзан|Despite the rain, the match continued.
on the other hand|нөгөө талаас|On the other hand, phones can be harmful.
whereas|харин (харьцуулахад)|I like tea, whereas my sister likes coffee.
because|учир нь|I stayed home because I was sick.
since|... учраас; ... -аас хойш|Since it was late, we took a taxi.
therefore|тиймээс|It was raining; therefore, we stayed inside.
as a result|үүний үр дүнд|He studied hard. As a result, he passed.
so|тиймээс|I was tired, so I went to bed.
for example|жишээ нь|Many sports, for example wrestling, are popular.
such as|тухайлбал|I like fruits such as apples and pears.
in conclusion|дүгнэж хэлэхэд|In conclusion, education is very important.
to sum up|товчхондоо|To sum up, the internet has pros and cons.
in my opinion|миний бодлоор|In my opinion, homework is useful.
I believe|би итгэдэг|I believe that everyone can learn English.
in fact|үнэндээ|In fact, he was right.
of course|мэдээж|Of course, money is important.
especially|ялангуяа|I love animals, especially horses.
unlike|ялгаатай нь|Unlike my brother, I am quiet.
similarly|үүнтэй адил|Similarly, girls enjoy sport too.
instead|оронд нь|Let's walk instead of taking the bus.
while|... байхад; харин|I read while my sister sleeps.
unless|... -хгүй бол|You will fail unless you study.
in order to|... -хын тулд|I study hard in order to pass the exam.
so that|... болохын тулд|Speak slowly so that I can understand.
then|дараа нь|First we ate, then we watched a film.
after that|үүний дараа|After that, we went home.
meanwhile|энэ хооронд|Meanwhile, my brother cooked dinner.
nowadays|өнөө үед|Nowadays, everyone has a phone.
in the past|урьд нь|In the past, people lived in gers.
for instance|тухайлбал|For instance, many students walk to school.
in other words|өөрөөр хэлбэл|In other words, practice makes perfect.
overall|ерөнхийдөө|Overall, it was a good trip.
on the whole|ерөнхийдөө|On the whole, I enjoy school.
generally|ерөнхийдөө|Generally, people are kind.
actually|үнэндээ|Actually, I don't like coffee.
besides|үүнээс гадна|Besides, it's too late to go now.
even though|... ч гэсэн|Even though he was tired, he finished.
as well as|... -аас гадна|She speaks English as well as Russian.
as long as|... л бол|You can go out as long as you finish your homework.
in contrast|үүний эсрэгээр|In contrast, village life is quiet.
apart from|...-аас гадна|Apart from English, I study Russian.`,
  },
  {
    id: 'feelings',
    title: 'Сэтгэл хөдлөл',
    words: `feeling|мэдрэмж|I can't hide my feelings.
emotion|сэтгэл хөдлөл|Music can express strong emotions.
happy|аз жаргалтай|I'm happy to see you.
sad|гунигтай|The film made me sad.
angry|уурласан|Dad was angry because I was late.
upset|сэтгэл гонсойсон|She was upset about her mark.
excited|догдолсон|I'm excited about the trip.
exciting|сэтгэл хөдөлгөм|The match was very exciting.
bored|уйдсан|I was bored during the long film.
boring|уйтгартай|The lecture was boring.
nervous|сандарсан|I always feel nervous before exams.
worried|санаа зовсон|My mother is worried about my health.
anxious|түгшсэн|He felt anxious about the interview.
afraid|айсан|My little sister is afraid of dogs.
scared|айсан, цочсон|I was scared of the dark.
frightened|айж цочсон|The loud noise frightened the baby.
surprised|гайхсан|I was surprised to see him there.
amazed|ихэд гайхсан|We were amazed by the view.
disappointed|урам хугарсан|I was disappointed with my score.
embarrassed|ичсэн|I was embarrassed when I fell.
ashamed|ичгүүртэй|He was ashamed of his behaviour.
proud|бахархсан|My parents are proud of me.
grateful|талархсан|I'm grateful for your help.
lonely|ганцаардсан|She felt lonely in the new city.
confused|ойлгомжгүй болсон|I'm confused about this rule.
satisfied|сэтгэл ханасан|The teacher was satisfied with our work.
relaxed|тайвширсан|I feel relaxed after a hot shower.
relieved|санаа амарсан|I was relieved when the exam ended.
stressed|стресстэй|Students feel stressed before the ЭЕШ.
annoyed|бухимдсан|I'm annoyed by the noise.
furious|галзууртлаа уурласан|He was furious when he saw the mess.
delighted|ихэд баярласан|We were delighted with the news.
miserable|шаналсан, золгүй|I felt miserable when I was ill.
hopeful|итгэл найдвартай|I'm hopeful about the future.
hopeless|найдваргүй|The situation looked hopeless.
mood|сэтгэлийн байдал|She is in a good mood today.
cry|уйлах|The baby cried all night.
laugh|инээх|We laughed at his jokes.
smile|инээмсэглэх|Smile at the camera!
homesick|гэрээ санасан|I felt homesick at summer camp.
hate|үзэн ядах|I hate waking up early.
fear|айдас|He has a fear of heights.
joy|баяр баясгалан|Her face was full of joy.
anger|уур хилэн|He couldn't control his anger.
sorrow|уй гашуу|She felt deep sorrow.
calm down|тайвшрах|Calm down and tell me what happened.
cheer up|баясах, сэтгэл сэргэх|Cheer up! It's not so bad.
feel like|хүсэх; ...мэт санагдах|I feel like eating pizza.
get angry|уурлах|Don't get angry with me.
in a bad mood|муу ааштай|He's in a bad mood today.`,
  },
  {
    id: 'health',
    title: 'Эрүүл мэнд, бие',
    words: `health|эрүүл мэнд|Sleep is important for your health.
healthy|эрүүл|Eat healthy food every day.
illness|өвчин|He missed school because of an illness.
disease|өвчин (хүнд)|Heart disease is common in old people.
symptom|шинж тэмдэг|A cough is a symptom of a cold.
fever|халуурах|The child has a high fever.
cough|ханиах; ханиад|I have had a cough for a week.
headache|толгой өвдөх|Too much screen time gives me a headache.
sore throat|хоолой өвдөх|I have a sore throat and can't speak.
injury|гэмтэл|He got an injury during the football match.
hurt|өвдөх; гэмтээх|My leg hurts after the run.
pain|өвдөлт|She felt a sharp pain in her back.
medicine|эм|Take this medicine three times a day.
pill|шахмал эм|Swallow the pill with water.
prescription|жор|The doctor gave me a prescription.
treatment|эмчилгээ|The treatment lasted a month.
recover|эдгэрэх|She recovered quickly after the operation.
operation|мэс засал|He needs an operation on his knee.
patient|өвчтөн|The nurse is caring for a patient.
nurse|сувилагч|My aunt works as a nurse.
hospital|эмнэлэг|He was taken to hospital.
ambulance|түргэн тусламж|Call an ambulance!
emergency|яаралтай тохиолдол|In an emergency, call 103.
diet|хооллолт|A balanced diet keeps you healthy.
exercise|дасгал хөдөлгөөн|Regular exercise makes your heart strong.
fit|чийрэг|Swimming keeps me fit.
weight|жин|He is trying to lose weight.
habit|зуршил|Smoking is a bad habit.
stress|стресс, сэтгэл түгшил|Exams cause a lot of stress.
relax|амрах, тайвшрах|I listen to music to relax.
sleep|унтах; нойр|Teenagers need eight hours of sleep.
tired|ядарсан|I was tired after the long day.
allergy|харшил|I have an allergy to cats.
vitamin|витамин|Fruit is full of vitamins.
infection|халдвар|Wash your hands to prevent infection.
virus|вирус|The flu is caused by a virus.
vaccine|вакцин|The vaccine protects children from measles.
blood|цус|He gave blood at the hospital.
heart|зүрх|The heart pumps blood.
lungs|уушиг|Smoking damages your lungs.
brain|тархи|The brain needs oxygen.
bone|яс|He broke a bone in his arm.
muscle|булчин|Exercise builds muscle.
skin|арьс|Protect your skin from the sun.
mental health|сэтгэцийн эрүүл мэнд|Talking about problems helps your mental health.
addicted|донтсон|Many teenagers are addicted to their phones.
sneeze|найтаах|Cover your mouth when you sneeze.
alcohol|архи, согтууруулах ундаа|Alcohol is harmful to young people.
prevent|урьдчилан сэргийлэх|Washing hands prevents illness.
check-up|эрүүл мэндийн үзлэг|I go for a check-up every year.`,
  },
  {
    id: 'food',
    title: 'Хоол хүнс',
    words: `ingredient|орц|Flour is the main ingredient of bread.
recipe|жор (хоолны)|This is my grandmother's recipe.
meal|хоол (нэг удаагийн)|Breakfast is the most important meal.
dish|хоол; таваг|Buuz is a traditional Mongolian dish.
taste|амт; амтлах|This soup tastes delicious.
delicious|амттай|The dumplings were delicious.
spicy|халуун ногоотой|I don't like spicy food.
sweet|чихэрлэг|This cake is too sweet.
sour|исгэлэн|Lemons are sour.
bitter|гашуун|Black coffee is bitter.
salty|давслаг|The soup is too salty.
fresh|шинэ, шинэхэн|Buy fresh vegetables at the market.
raw|түүхий|Don't eat raw meat.
boil|буцалгах|Boil the water first.
fry|шарах (тосонд)|Fry the onions for five minutes.
bake|жигнэх (зууханд)|My mother bakes bread on Sundays.
roast|шарах (зууханд)|We roasted a chicken for dinner.
steam|уураар жигнэх|Buuz are steamed for twenty minutes.
mix|холих|Mix the flour and the eggs.
slice|зүсэм; зүсэх|Cut the bread into slices.
chop|жижиглэх|Chop the carrots.
pour|асгах, хийх|Pour the milk into a glass.
flour|гурил|We need two cups of flour.
dairy|сүүн бүтээгдэхүүн|Mongolians eat a lot of dairy food.
cheese|бяслаг|Aaruul is a kind of dried cheese.
yoghurt|тараг|I eat yoghurt for breakfast.
grain|үр тариа|Rice is a grain.
vegetable|хүнсний ногоо|Eat more vegetables.
fruit|жимс|Apples are my favourite fruit.
protein|уураг|Meat and eggs are rich in protein.
fat|өөх тос|This food contains too much fat.
sugar|элсэн чихэр|Too much sugar is bad for your teeth.
snack|хөнгөн зууш|I have a snack after school.
junk food|хог хоол|Junk food is cheap but unhealthy.
vegetarian|цагаан хоолтон|My friend is a vegetarian.
hungry|өлссөн|I'm hungry, let's eat.
thirsty|цангасан|Drink water when you are thirsty.
portion|порц, хэмжээ|The portions in this café are large.
menu|цэс|Can I see the menu, please?
order|захиалах|I ordered noodles and tea.
bill|тооцоо|Can we have the bill, please?
waiter|зөөгч|The waiter brought our food.
cook|хоол хийх; тогооч|My father cooks dinner on weekends.
kitchen|гал тогоо|The kitchen smells of fresh bread.
homemade|гэрийн (гараар хийсэн)|Homemade buuz are the best.
nutrition|шим тэжээл|Good nutrition helps children grow.
nutritious|тэжээллэг|Milk is very nutritious.
organic|органик|Organic vegetables are grown without chemicals.
leftovers|хоолны үлдэгдэл|We ate the leftovers for lunch.
starving|өлсөж үхэх шахсан|I'm starving after the long walk.`,
  },
  {
    id: 'city',
    title: 'Хот, гэр орон',
    words: `city|хот|Ulaanbaatar is the biggest city in Mongolia.
capital|нийслэл|Ulaanbaatar is the capital.
countryside|хөдөө|I spend summer in the countryside.
village|тосгон|He grew up in a small village.
district|дүүрэг|I live in Bayanzurkh district.
neighbourhood|хороолол, ойр орчим|Our neighbourhood is quiet.
neighbour|хөрш|Our neighbours are very friendly.
apartment|орон сууц|We live in a new apartment.
building|барилга|The building has twenty floors.
floor|давхар; шал|My flat is on the fifth floor.
furniture|тавилга|We bought new furniture.
bedroom|унтлагын өрөө|I share a bedroom with my brother.
living room|зочны өрөө|We watch TV in the living room.
bathroom|угаалгын өрөө|The bathroom is next to the kitchen.
balcony|тагт|We grow flowers on the balcony.
rent|түрээслэх; түрээс|They rent a flat near the university.
move|нүүх|We moved to a new house last year.
square|талбай|Sukhbaatar Square is in the city centre.
crowded|хүн ихтэй|The market is always crowded.
noisy|чимээ шуугиантай|The street is noisy at night.
quiet|нам гүм|The library is very quiet.
pavement|явган хүний зам|Walk on the pavement.
traffic|хөдөлгөөн (замын)|There is heavy traffic in the morning.
public transport|нийтийн тээвэр|I go to school by public transport.
bus stop|автобусны буудал|Wait for me at the bus stop.
pedestrian|явган зорчигч|Drivers must stop for pedestrians.
parking|зогсоол|There is no parking near the school.
park|цэцэрлэгт хүрээлэн|Let's meet in the park.
shopping centre|худалдааны төв|The new shopping centre is huge.
playground|тоглоомын талбай|Children play in the playground.
cinema|кино театр|Let's meet at the cinema at six.
pharmacy|эмийн сан|Buy the medicine at the pharmacy.
post office|шуудан|Send the parcel from the post office.
heating|халаалт|The heating comes on in September.
electricity bill|цахилгааны төлбөр|Our electricity bill is high in winter.
convenient|тохиромжтой|Living near school is convenient.
comfortable|тухтай|The new sofa is comfortable.
safe|аюулгүй|Is this area safe at night?
dangerous|аюултай|Crossing here is dangerous.
skyscraper|тэнгэр баганадсан барилга|Many skyscrapers were built downtown.
suburb|хотын зах|Many ger districts are in the suburbs.
ger district|гэр хороолол|Many families live in the ger districts.
resident|оршин суугч|Residents complained about the smog.
city centre|хотын төв|The city centre is always busy.
lift|цахилгаан шат|Take the lift to the tenth floor.
construction|барилгын ажил|There is construction on our street.
street|гудамж|Our street is very busy.
bridge|гүүр|A new bridge was built over the river.
tidy|цэвэрхэн; цэгцлэх|Keep your room tidy.
decorate|чимэглэх|We decorated the room for the party.`,
  },
  {
    id: 'sport',
    title: 'Спорт, чөлөөт цаг',
    words: `hobby|хобби, сонирхол|My hobby is playing chess.
free time|чөлөөт цаг|What do you do in your free time?
leisure|чөлөөт цаг, амралт|Reading is my favourite leisure activity.
team|баг|Our team won the match.
match|тоглолт|The match ended in a draw.
competition|тэмцээн|She won first place in the competition.
tournament|аварга шалгаруулах тэмцээн|Our school held a basketball tournament.
champion|аварга|He became the national wrestling champion.
win|ялах|We won three games in a row.
lose|ялагдах; алдах|Our team lost by one point.
draw|тэнцээ|The game was a draw.
score|оноо авах; оноо|She scored two goals.
goal|гоол; зорилго|He kicked the ball into the goal.
coach|дасгалжуулагч|Our coach is very strict.
player|тоглогч|He is the best player on our team.
referee|шүүгч|The referee stopped the game.
opponent|өрсөлдөгч|Our opponents were very strong.
stadium|цэнгэлдэх хүрээлэн|The stadium was full of fans.
fan|хөгжөөн дэмжигч|Football fans were singing.
practise|дадлага хийх|I practise the piano every day.
train|бэлтгэл хийх|The team trains three times a week.
race|уралдаан|Horse racing is popular during Naadam.
wrestling|бөх|Wrestling is the national sport of Mongolia.
archery|сур харваа|Archery is one of the three manly games.
athlete|тамирчин|Athletes must eat well.
medal|медаль|She won a gold medal.
record|рекорд; бичлэг|He broke the world record.
equipment|тоног төхөөрөмж|Ski equipment is expensive.
gym|биеийн тамирын заал|I go to the gym after school.
join|нэгдэх, элсэх|I joined the school chess club.
club|клуб, дугуйлан|Our English club meets on Fridays.
member|гишүүн|He is a member of the debate club.
take part in|оролцох|Thirty schools took part in the contest.
compete|өрсөлдөх|Teams from ten provinces competed.
cycling|дугуй унах|Cycling is good exercise.
hiking|явган аялал|We went hiking in the mountains.
camping|майхантай аялал|We go camping every summer.
skating|тэшүүр|Skating on the frozen river is fun.
collect|цуглуулах|My brother collects stamps.
board game|ширээний тоглоом|We played board games all evening.
spare time|сул цаг|I read books in my spare time.
entertainment|зугаа цэнгэл|The city offers lots of entertainment.
enjoy|таашаах|I enjoy watching football.
interested in|сонирхдог|I am interested in photography.
keen on|дуртай, шимтдэг|She is keen on dancing.
concert|тоглолт (хөгжмийн)|We went to a rock concert.
exhibition|үзэсгэлэн|There is an art exhibition at the museum.
fitness|бие бялдар|I go running to improve my fitness.
instrument|хөгжмийн зэмсэг|The morin khuur is a Mongolian instrument.
amateur|сонирхогч|He is an amateur photographer.`,
  },
  {
    id: 'nature',
    title: 'Байгаль, цаг агаар',
    words: `environment|хүрээлэн буй орчин|We must protect the environment.
pollution|бохирдол|Air pollution is a big problem in Ulaanbaatar.
pollute|бохирдуулах|Factories pollute the rivers.
climate|уур амьсгал|Mongolia has a harsh continental climate.
climate change|уур амьсгалын өөрчлөлт|Climate change causes more droughts.
global warming|дэлхийн дулаарал|Global warming melts the glaciers.
temperature|температур|The temperature drops to minus forty in winter.
weather forecast|цаг агаарын мэдээ|The weather forecast says it will snow.
drought|ган|The drought killed many animals.
dzud|зуд|A dzud is a very harsh winter for herders.
flood|үер|The flood destroyed several houses.
storm|шуурга|A dust storm hit the Gobi.
earthquake|газар хөдлөлт|The earthquake damaged many buildings.
disaster|гамшиг|Floods are natural disasters.
desert|цөл|The Gobi is a large desert.
desertification|цөлжилт|Desertification is spreading in Mongolia.
forest|ой|Forests give us clean air.
cut down|огтлох|People cut down too many trees.
grassland|бэлчээр, тал хээр|Mongolia's grasslands are huge.
river|гол|The Tuul River flows through the capital.
lake|нуур|Khuvsgul is the deepest lake in Mongolia.
mountain|уул|We climbed the mountain on Sunday.
valley|хөндий|The valley is green in summer.
wildlife|зэрлэг амьтад|The park protects wildlife.
endangered|устах аюулд орсон|The snow leopard is an endangered animal.
extinct|устаж үгүй болсон|Dinosaurs are extinct.
species|зүйл (амьтан, ургамлын)|Many species live in the forest.
protect|хамгаалах|We should protect rare animals.
conservation|байгаль хамгаалал|Conservation of water is important.
natural resources|байгалийн баялаг|Mongolia is rich in natural resources.
mining|уул уурхай|Mining is important for the economy.
recycle|дахин боловсруулах|We recycle plastic bottles.
rubbish|хог|Don't leave rubbish in the park.
waste|хог хаягдал; үрэх|Don't waste water.
plastic|хуванцар|Plastic takes hundreds of years to break down.
energy|эрчим хүч|Solar energy is clean.
renewable|сэргээгдэх|Wind is a renewable source of energy.
fossil fuels|чулуужсан түлш|Coal is a fossil fuel.
coal|нүүрс|Many families burn coal in winter.
dust|тоос|The wind carried dust from the Gobi.
smog|утаа манан|The city is covered with smog in winter.
carbon dioxide|нүүрсхүчлийн хий|Cars produce carbon dioxide.
greenhouse effect|хүлэмжийн нөлөө|The greenhouse effect warms the planet.
oxygen|хүчилтөрөгч|Trees produce oxygen.
season|улирал|Autumn is my favourite season.
freezing|тэсгэм хүйтэн|It is freezing outside.
humid|чийглэг|The weather in Korea is humid.
dry|хуурай|The air in Mongolia is very dry.
windy|салхитай|Spring in Mongolia is very windy.
melt|хайлах|The snow melts in April.`,
  },
  {
    id: 'tech',
    title: 'Технологи, интернэт',
    words: `technology|технологи|Technology changes our lives.
device|төхөөрөмж|Phones and tablets are useful devices.
smartphone|ухаалаг утас|Almost everyone has a smartphone.
computer|компьютер|I use the computer for homework.
laptop|зөөврийн компьютер|My laptop is light and fast.
screen|дэлгэц|Don't look at the screen for too long.
keyboard|гар (компьютерын)|The keyboard is broken.
software|програм хангамж|You need new software for this.
application|програм, апп|Download the application from the store.
download|татаж авах|I downloaded a new game.
upload|байршуулах|She uploaded the photos.
install|суулгах|Install the app on your phone.
update|шинэчлэх; шинэчлэл|Update your phone regularly.
website|вэб сайт|Our school has its own website.
online|онлайн|I take English lessons online.
offline|интернэтгүй|You can read this book offline.
connection|холболт|The internet connection is slow.
wireless|утасгүй|The café has free wireless internet.
password|нууц үг|Never share your password.
username|хэрэглэгчийн нэр|Enter your username and password.
log in|нэвтрэх|Log in with your username.
search|хайх|Search for the answer online.
browser|хөтөч|Open the link in your browser.
social media|олон нийтийн сүлжээ|Teenagers spend hours on social media.
post|нийтлэл; нийтлэх|She posted a photo on Facebook.
share|хуваалцах|Share the link with your friends.
message|мессеж|I sent you a message.
data|өгөгдөл, мэдээлэл|The app collects a lot of data.
file|файл|Save the file before you close it.
attachment|хавсралт|I sent the file as an attachment.
delete|устгах|I deleted the old photos.
link|холбоос|Click the link to open the page.
hacker|хакер|Hackers stole the passwords.
security|аюулгүй байдал|Online security is very important.
privacy|хувийн нууц|Protect your privacy on the internet.
artificial intelligence|хиймэл оюун ухаан|Artificial intelligence can translate languages.
robot|робот|Robots work in many factories.
invent|зохион бүтээх|Who invented the telephone?
invention|шинэ бүтээл|The internet is a great invention.
digital|дижитал, тоон|We live in a digital world.
electronic|цахим, электрон|Electronic books are cheap.
battery|батарей|My phone battery is low.
charge|цэнэглэх|I need to charge my phone.
gadget|жижиг төхөөрөмж|He loves new gadgets.
program|програм бичих; програм|She can program in C++.
code|код|He writes code for a game company.
user|хэрэглэгч|The app has a million users.
access|хандах; хандалт|Students have free access to the library.
cyberbullying|цахим дээрэлхэл|Cyberbullying is a serious problem.
screen time|дэлгэцийн өмнөх цаг|Too much screen time is bad for your eyes.`,
  },
  {
    id: 'media',
    title: 'Хэвлэл мэдээлэл, харилцаа',
    words: `media|хэвлэл мэдээлэл|The media influences young people.
news|мэдээ|I watch the news every evening.
newspaper|сонин|My grandfather reads the newspaper daily.
magazine|сэтгүүл|She buys a fashion magazine every month.
article|нийтлэл|I read an interesting article about space.
headline|гарчиг|The headline was about the election.
journalist|сэтгүүлч|The journalist interviewed the president.
reporter|сурвалжлагч|A reporter asked many questions.
interview|ярилцлага|I watched an interview with a famous singer.
broadcast|нэвтрүүлэх|The match was broadcast live.
channel|суваг|Which channel shows the cartoons?
programme|нэвтрүүлэг|It is a programme about animals.
advertisement|сурталчилгаа|There are too many advertisements on TV.
advertise|сурталчлах|Companies advertise on social media.
audience|үзэгчид, сонсогчид|The audience clapped loudly.
viewer|үзэгч|The show has millions of viewers.
influence|нөлөөлөх; нөлөө|Advertising influences what we buy.
information|мэдээлэл|The internet is full of information.
source|эх сурвалж|Always check the source of the news.
fake news|худал мэдээ|Fake news spreads quickly online.
opinion|санал бодол|In my opinion, social media is useful.
communicate|харилцах|We communicate by phone and email.
communication|харилцаа холбоо|Good communication is important in a team.
conversation|яриа|We had a long conversation.
announce|зарлах|The school announced the exam dates.
publish|хэвлэн нийтлэх|The book was published in 2020.
print|хэвлэх|Print your essay on A4 paper.
documentary|баримтат кино|We watched a documentary about whales.
series|цуврал|I'm watching a Korean series.
episode|анги (цувралын)|The last episode was exciting.
celebrity|алдартан|Many teenagers follow celebrities online.
influencer|инфлюенсер|That influencer has two million followers.
popular|олны танил, түгээмэл|Football is popular all over the world.
entertain|зугаацуулах|The show entertained the audience.
inform|мэдээлэх|Please inform the teacher if you are sick.
review|шүүмж|The film got good reviews.
blog|блог|She writes a blog about travel.
podcast|подкаст|I listen to English podcasts.
subscribe|захиалах (дагах)|Subscribe to our channel!
comment|сэтгэгдэл|He left a comment under the video.
trend|чиг хандлага|Short videos are a big trend now.
viral|маш хурдан тархсан|The video went viral.
mass media|олон нийтийн мэдээллийн хэрэгсэл|Mass media shapes public opinion.
press|хэвлэл|The press wrote about the scandal.
quote|иш татах; ишлэл|He quoted a famous writer.
accurate|үнэн зөв|The report gave accurate information.
biased|нэг талыг барьсан|The article was biased.
censorship|цензур|There is no censorship on this site.
freedom of speech|үг хэлэх эрх чөлөө|Freedom of speech is a human right.
signal|дохио|There is no phone signal in the mountains.`,
  },
  {
    id: 'travel',
    title: 'Аялал, тээвэр',
    words: `travel|аялах|I want to travel around the world.
trip|аялал (богино)|We went on a school trip to Kharkhorin.
journey|аян замын туулал|The journey took ten hours.
tourist|жуулчин|Many tourists visit Mongolia in summer.
tourism|аялал жуулчлал|Tourism is growing in our country.
destination|очих газар|Paris is a popular destination.
abroad|гадаадад|She studied abroad for a year.
passport|паспорт|Don't forget your passport.
visa|виз|You need a visa to visit some countries.
luggage|ачаа тээш|My luggage was too heavy.
suitcase|чемодан|Pack your suitcase the night before.
backpack|үүргэвч|I carry my books in a backpack.
ticket|тасалбар|I bought a train ticket online.
book|захиалах|We booked a hotel room.
reservation|захиалга|I have a reservation for two nights.
accommodation|байр, буудал|Accommodation in the city is expensive.
hotel|зочид буудал|The hotel was near the beach.
guest|зочин|The guests arrived late.
flight|нислэг|Our flight was delayed.
airport|нисэх буудал|We arrived at the airport early.
departure|хөдлөх, явах|The departure time is 8 a.m.
arrival|ирэх|Check the arrival time of the train.
delay|хойшлох; саатал|The bus was delayed by snow.
cancel|цуцлах|The flight was cancelled.
passenger|зорчигч|The bus was full of passengers.
transport|тээвэр|Public transport in the city is cheap.
vehicle|тээврийн хэрэгсэл|The road is closed to vehicles.
traffic jam|замын түгжрэл|I was late because of a traffic jam.
crossroads|уулзвар|Turn left at the crossroads.
route|маршрут, зам|This is the fastest route to school.
map|газрын зураг|Look at the map.
direction|чиглэл|Which direction is the station?
distance|зай|What is the distance to Erdenet?
explore|судлах, танин мэдэх|We explored the old town.
sightseeing|үзэмжит газар үзэх|We went sightseeing in Beijing.
souvenir|дурсгалын зүйл|I bought a souvenir for my mother.
guide|хөтөч|Our guide spoke three languages.
local|нутгийн|Try the local food.
foreign|гадаад|I'd like to learn a foreign language.
border|хил|We crossed the border into Russia.
currency|валют|The local currency is the tugrik.
exchange|солих|I exchanged dollars for tugriks.
landscape|байгалийн үзэмж|The landscape of the Gobi is beautiful.
coast|далайн эрэг|We drove along the coast.
island|арал|Japan is made up of islands.
ride|унах (морь, дугуй)|I rode a camel in the Gobi.
miss|хоцрох (унаанаас)|Hurry or we'll miss the bus.
check in|бүртгүүлэх|We checked in at the hotel at noon.
get on|суух (унаанд)|Get on the bus at the next stop.
get off|буух|Get off at the central square.`,
  },
  {
    id: 'jobs',
    title: 'Ажил мэргэжил',
    words: `job|ажил|My father has a good job.
career|ажил мэргэжлийн зам|She wants a career in medicine.
profession|мэргэжил|Teaching is an important profession.
occupation|эрхэлдэг ажил|Please write your occupation on the form.
employ|ажиллуулах|The company employs 200 people.
employer|ажил олгогч|My employer gave me a day off.
employee|ажилтан|The bank has many employees.
unemployed|ажилгүй|He has been unemployed for a year.
salary|цалин|Doctors earn a good salary.
earn|олох (мөнгө)|How much does a nurse earn?
apply for|өргөдөл гаргах|I applied for a summer job.
application form|анкет, өргөдлийн маягт|Fill in the application form.
CV|намтар (CV)|Send your CV to the company.
experience|туршлага|Do you have any work experience?
qualification|мэргэшил|You need a good qualification for this job.
workplace|ажлын байр|Our workplace is friendly.
colleague|хамт олон, хамтран ажиллагч|My colleagues are very kind.
manager|менежер|The manager is in a meeting.
boss|дарга|My boss is very strict.
office|оффис, ажлын өрөө|He works in an office.
company|компани|She works for an IT company.
business|бизнес|My uncle runs a small business.
client|үйлчлүүлэгч, захиалагч|The lawyer met a new client.
part-time|цагийн|I have a part-time job at a café.
full-time|бүтэн цагийн|My mother works full-time.
shift|ээлж (ажлын)|Nurses often work night shifts.
retire|тэтгэвэрт гарах|My grandfather retired last year.
hire|ажилд авах|The shop hired two new workers.
fire|ажлаас халах|He was fired for being late.
promotion|албан тушаал ахих|She got a promotion last month.
overtime|илүү цаг|She often works overtime.
deadline|эцсийн хугацаа|The deadline is next Monday.
engineer|инженер|My brother is a civil engineer.
lawyer|хуульч|The lawyer helped him in court.
accountant|нягтлан бодогч|An accountant works with numbers.
architect|архитектор|The architect designed a new school.
mechanic|механик|The mechanic fixed our car.
farmer|тариаланч|Farmers grow wheat in the north.
herder|малчин|Herders move with their animals.
pilot|нисгэгч|He wants to be a pilot.
programmer|программист|Programmers write computer code.
scientist|эрдэмтэн|The scientist made an important discovery.
designer|дизайнер|She is a fashion designer.
electrician|цахилгаанчин|The electrician fixed the lights.
volunteer work|сайн дурын ажил|Volunteer work gives you experience.
work hard|шаргуу ажиллах|You must work hard to succeed.
team work|багаар ажиллах|Team work is important in this job.
earn a living|амьжиргаагаа залгуулах|He earns a living as a taxi driver.
dream job|мөрөөдлийн ажил|My dream job is to be a game designer.
ambition|хүсэл зорилго|Her ambition is to become a pilot.`,
  },
  {
    id: 'money',
    title: 'Мөнгө, худалдаа',
    words: `money|мөнгө|Don't waste your money.
cash|бэлэн мөнгө|Can I pay in cash?
coin|зоос|I found a coin on the floor.
banknote|дэвсгэрт|The banknote has Chinggis Khaan on it.
price|үнэ|The price of meat went up.
cost|үнэтэй байх; зардал|How much does this cost?
expensive|үнэтэй|This phone is too expensive.
cheap|хямд|Fruit is cheap in summer.
afford|хүрэлцэх (мөнгө)|I can't afford a new laptop.
spend|зарцуулах|I spend too much money on snacks.
save|хэмнэх, хуримтлуулах|I'm saving money for a bicycle.
borrow|зээлж авах|Can I borrow some money?
lend|зээлдүүлэх|Could you lend me 5,000 tugriks?
owe|өртэй байх|I owe my sister some money.
debt|өр|He is in debt.
loan|зээл|They took a loan from the bank.
bank|банк|I opened an account at the bank.
account|данс|Put the money into your bank account.
budget|төсөв|We have a small budget for the trip.
income|орлого|Their family income is low.
tax|татвар|Everyone must pay tax.
pay|төлөх|I paid for the tickets.
receipt|баримт|Keep the receipt.
discount|хөнгөлөлт|Students get a ten percent discount.
sale|хямдрал; борлуулалт|The shop has a big sale.
bargain|хямд ашигтай худалдан авалт|This jacket was a real bargain.
shop|дэлгүүр; дэлгүүр хэсэх|I shop at the market.
customer|худалдан авагч|The shop has many customers.
shop assistant|худалдагч|The shop assistant helped me find a size.
market|зах|We buy meat at the market.
goods|бараа|The shop sells Korean goods.
product|бүтээгдэхүүн|This product is made in Mongolia.
brand|брэнд, нэр|Which brand is your phone?
quality|чанар|Cheap things are often low quality.
refund|мөнгө буцаан олголт|I asked for a refund.
wallet|түрийвч|I lost my wallet on the bus.
try on|өмсөж үзэх|Can I try on these shoes?
size|хэмжээ, размер|What size do you wear?
pocket money|халаасны мөнгө|My parents give me pocket money every week.
credit card|кредит карт|You can pay by credit card.
online shopping|онлайн худалдаа|Online shopping is very convenient.
deliver|хүргэх|They delivered the parcel to my house.
delivery|хүргэлт|Delivery is free.
economy|эдийн засаг|Mining is important for the economy.
wealthy|баян|He comes from a wealthy family.
poor|ядуу|Many poor families need help.
poverty|ядуурал|Education helps reduce poverty.
waste money|мөнгө үрэх|Don't waste money on things you don't need.
worth|үнэ цэнэтэй|This book is worth reading.
value|үнэ цэнэ|Health has more value than money.`,
  },
  {
    id: 'culture',
    title: 'Соёл, уламжлал, урлаг',
    words: `culture|соёл|Every country has its own culture.
tradition|уламжлал|Tsagaan Sar is an old tradition.
traditional|уламжлалт|The deel is traditional Mongolian clothing.
custom|заншил|It is a custom to greet elders first.
festival|наадам, баяр|Naadam is our biggest festival.
ceremony|ёслол|The opening ceremony was amazing.
heritage|өв|Throat singing is part of our cultural heritage.
history|түүх|I love learning about Mongolian history.
ancient|эртний|Kharkhorin was an ancient capital.
empire|эзэнт гүрэн|The Mongol Empire was very large.
century|зуун|It happened in the thirteenth century.
nomad|нүүдэлчин|Nomads move with the seasons.
nomadic|нүүдлийн|Nomadic life is hard but free.
ger|гэр|My grandparents live in a ger.
religion|шашин|Buddhism is the main religion in Mongolia.
belief|итгэл үнэмшил|People have different beliefs.
art|урлаг|She studies art at university.
artist|зураач, уран бүтээлч|The artist painted a horse.
painting|уран зураг|This painting is very old.
sculpture|баримал|There is a sculpture in the square.
museum|музей|We visited the National Museum.
literature|уран зохиол|I like Mongolian literature.
novel|роман|I'm reading a novel by Lodoidamba.
poem|шүлэг|We learned a poem by Natsagdorj.
poet|яруу найрагч|He is a famous poet.
writer|зохиолч|The writer won a big prize.
author|зохиогч|Who is the author of this book?
theatre|театр|We went to the theatre on Friday.
performance|тоглолт, үзүүлбэр|The performance was excellent.
perform|тоглох, үзүүлэх|The students performed a traditional dance.
musician|хөгжимчин|My uncle is a musician.
throat singing|хөөмий|Throat singing is unique to our region.
folk|ардын|We sang folk songs.
dance|бүжиг|Biyelgee is a traditional dance.
costume|хувцас (тайзны, үндэсний)|The dancers wore colourful costumes.
national|үндэсний|The horse is a national symbol.
identity|өвөрмөц байдал, хэн болох|Language is part of our identity.
language|хэл|Mongolian is my native language.
native|төрөлх|English is not my native language.
script|бичиг|We are learning the traditional Mongolian script.
symbol|бэлгэдэл|The soyombo is a national symbol.
ritual|зан үйл|Offering milk is an old ritual.
temple|сүм хийд|Gandan is a famous temple.
craft|гар урлал|Felt making is a traditional craft.
film|кино|I watched a Mongolian film yesterday.
director|найруулагч|The director made a film about Naadam.
famous|нэртэй, алдартай|Chinggis Khaan is famous all over the world.
admire|биширэх|I admire his talent.
talent|авьяас|She has a talent for music.
masterpiece|шилдэг бүтээл|This painting is a masterpiece.`,
  },
  {
    id: 'science',
    title: 'Шинжлэх ухаан',
    words: `science|шинжлэх ухаан|Science helps us understand the world.
scientific|шинжлэх ухааны|They did a scientific experiment.
experiment|туршилт|We did an experiment in the chemistry lab.
laboratory|лаборатори|The laboratory has new equipment.
discover|нээх|Who discovered penicillin?
discovery|нээлт|It was an important discovery.
theory|онол|Einstein's theory changed physics.
prove|батлах|Can you prove your idea?
evidence|нотолгоо|There is no evidence for this idea.
result|үр дүн|The results of the experiment were surprising.
measure|хэмжих|Measure the length of the table.
observe|ажиглах|Observe the changes carefully.
telescope|дуран|We looked at the moon through a telescope.
sample|дээж|They took a water sample from the river.
method|арга|This method is simple and fast.
physics|физик|Physics is about energy and forces.
chemistry|хими|Chemistry is my hardest subject.
biology|биологи|In biology we study living things.
geography|газарзүй|Geography teaches us about the Earth.
mathematics|математик|Mathematics is useful in every job.
calculate|тооцоолох|Calculate the area of the circle.
equation|тэгшитгэл|Solve the equation.
formula|томьёо|Remember this formula for the exam.
percentage|хувь|What percentage of students passed?
average|дундаж|The average mark was 75.
planet|гараг|Mars is a red planet.
universe|орчлон ертөнц|The universe is very big.
space|сансар|Gurragchaa was the first Mongolian in space.
solar system|нарны аймаг|There are eight planets in the solar system.
gravity|таталцал|Gravity keeps us on the ground.
atom|атом|Everything is made of atoms.
cell|эс|The body is made of millions of cells.
gene|ген|Our genes come from our parents.
evolution|хувьсал|Darwin wrote about evolution.
organism|организм|Bacteria are tiny organisms.
chemical|химийн бодис|Some chemicals are dangerous.
substance|бодис|Water is a natural substance.
liquid|шингэн|Water is a liquid.
solid|хатуу биет|Ice is a solid.
gas|хий|Oxygen is a gas.
electricity|цахилгаан|Electricity powers our homes.
force|хүч|Force makes objects move.
heat|дулаан|The sun gives heat and light.
surface|гадаргуу|The surface of the moon is dusty.
microscope|микроскоп|We looked at cells under a microscope.
inventor|зохион бүтээгч|Edison was a great inventor.
researcher|судлаач|The researchers studied the effects of smog.
conclusion|дүгнэлт|What is your conclusion?
predict|урьдчилан таамаглах|Scientists predict more storms.
hypothesis|таамаглал|Test your hypothesis with an experiment.`,
  },
  {
    id: 'society',
    title: 'Нийгэм, асуудал',
    words: `society|нийгэм|Young people are the future of society.
social|нийгмийн|Unemployment is a social problem.
problem|асуудал|Traffic is a big problem in the city.
issue|асуудал (хэлэлцэх)|We discussed environmental issues.
solution|шийдэл|We need a solution to air pollution.
solve|шийдэх|How can we solve this problem?
government|засгийн газар|The government built new schools.
law|хууль|Everyone must obey the law.
rule|дүрэм|Follow the school rules.
right|эрх|Children have the right to education.
citizen|иргэн|Every citizen should vote.
vote|санал өгөх|You can vote at eighteen.
election|сонгууль|The election is next year.
president|ерөнхийлөгч|The president gave a speech.
parliament|парламент, их хурал|The parliament passed a new law.
population|хүн ам|Mongolia's population is about 3.5 million.
crime|гэмт хэрэг|Crime is rising in big cities.
criminal|гэмт хэрэгтэн|The police caught the criminal.
police|цагдаа|Call the police!
steal|хулгайлах|Someone stole my bike.
punishment|шийтгэл|The punishment was too hard.
violence|хүчирхийлэл|There is too much violence in films.
bullying|дээрэлхэлт|Bullying is a problem in many schools.
unemployment|ажилгүйдэл|Unemployment is high among young people.
homeless|орон гэргүй|Some homeless people sleep in the heating pipes.
charity|буяны байгууллага|She gives money to charity.
equality|тэгш байдал|Men and women should have equality.
gender|хүйс|Jobs should not depend on gender.
discrimination|ялгаварлан гадуурхалт|Discrimination is against the law.
migration|шилжилт хөдөлгөөн|Migration to the capital is increasing.
urban|хотын|Urban life is busy.
rural|хөдөөний|Many rural children go to boarding schools.
overcrowded|хэт хөл хөдөлгөөнтэй|The buses are overcrowded in the morning.
infrastructure|дэд бүтэц|The city needs better infrastructure.
corruption|авлига|Corruption hurts the economy.
community|олон нийт, хамт олон|Our community cleaned the park.
develop|хөгжих|Mongolia is developing quickly.
development|хөгжил|Education is important for development.
protest|эсэргүүцлийн жагсаал|Students held a protest against smog.
benefit|ашиг тус|Sport has many benefits.
disadvantage|сул тал|The disadvantage of city life is noise.
advantage|давуу тал|The advantage of the internet is speed.
cause|шалтгаан; учруулах|Coal stoves cause air pollution.
effect|үр дагавар|Smog has a bad effect on health.
affect|нөлөөлөх|Pollution affects our health.
increase|нэмэгдэх|The number of cars has increased.
decrease|буурах|Crime has decreased this year.
responsibility|хариуцлага|Protecting nature is everyone's responsibility.
volunteer|сайн дурын|Volunteers helped after the flood.
peace|энх тайван|Everyone wants peace.`,
  },
  {
    id: 'phrasal',
    title: 'Хэлц үйл үг',
    words: `give up|больж орхих|Don't give up, you can do it!
find out|олж мэдэх|I found out the answer on the internet.
look for|хайх|I'm looking for my keys.
look forward to|тэсэн ядан хүлээх|I look forward to the holidays.
look up|(толь бичигт) хайх|Look up the word in the dictionary.
turn on|асаах|Turn on the light, please.
turn off|унтраах|Turn off your phone in class.
turn down|татгалзах; багасгах|He turned down the job offer.
put on|өмсөх|Put on your coat, it's cold.
take off|тайлах; хөөрөх|Take off your shoes. The plane took off.
pick up|авах (очиж)|My father picks me up after school.
carry on|үргэлжлүүлэх|Carry on reading, please.
come back|буцаж ирэх|Come back home before nine.
go on|үргэлжлэх|The meeting went on for hours.
get up|босох|I get up at seven.
wake up|сэрэх|I woke up late today.
run out of|дуусах (нөөц)|We ran out of milk.
set up|байгуулах|They set up a new company.
make up|зохиох; эвлэрэх|He made up a story. They made up after the fight.
put off|хойшлуулах|Don't put off your homework.
call off|цуцлах|The match was called off because of snow.
fill in|бөглөх|Fill in the form.
figure out|ойлгох, олох|I can't figure out this problem.
work out|дасгал хийх; шийдэх|I work out at the gym. We worked out a plan.
deal with|шийдвэрлэх, харьцах|How do you deal with stress?
come up with|санаа гаргах|She came up with a great idea.
get along|эвтэй байх|We get along very well.
catch up|гүйцэх|I need to catch up with my classmates.
keep up|хөл нийлүүлэх|Walk faster, I can't keep up.
point out|заах, онцлох|The teacher pointed out my mistakes.
put up with|тэвчих|I can't put up with the noise.
run into|санамсаргүй тааралдах|I ran into my old teacher in the shop.
show up|ирэх, гарч ирэх|He didn't show up for the meeting.
take care of|асрах|She takes care of her grandmother.
throw away|хаях|Don't throw away plastic bottles.
try out|туршиж үзэх|I tried out the new app.
come across|санамсаргүй олох|I came across an old photo.
get over|давах, эдгэрэх|It took weeks to get over the flu.
go through|туулах|She went through a hard time.
hand out|тарааж өгөх|The teacher handed out the tests.
hang out|цагийг өнгөрөөх (найзуудтай)|We hang out at the mall.
let down|урмыг хугалах|Don't let your team down.
look into|судлах, шалгах|The police are looking into the case.
make sure|итгэлтэй болох|Make sure you lock the door.
pass away|нас барах|My great-grandfather passed away last year.
set off|хөдлөх|We set off at dawn.
sort out|цэгцлэх, шийдэх|Let's sort out this problem.
take up|(хобби) эхлэх|I took up yoga last year.
stand for|илэрхийлэх, төлөөлөх|What does "UN" stand for?
cut down on|багасгах|I'm cutting down on sugar.`,
  },
  {
    id: 'academic',
    title: 'Эрдмийн үг (ЭЕШ, зохион бичлэг)',
    words: `interpret|тайлбарлах|How do you interpret this graph?
compare|харьцуулах|Compare city life with country life.
contrast|эсрэгцүүлэх|Contrast the two opinions.
describe|тодорхойлох, дүрслэх|Describe your best friend.
define|тодорхойлолт өгөх|Define the word "democracy".
evaluate|үнэлэх|Evaluate the results of the survey.
suggest|санал болгох|I suggest that we meet at five.
recommend|зөвлөх|I recommend this book to everyone.
justify|үндэслэх|Justify your answer with examples.
claim|гэж мэдэгдэх|He claims that he saw a UFO.
illustrate|жишээгээр харуулах|This chart illustrates the changes.
include|багтаах|The price includes breakfast.
involve|хамрах, оролцуулах|The job involves a lot of travel.
require|шаардах|This job requires good English.
provide|хангах, өгөх|The school provides free lunch.
consider|авч үзэх|Consider all the options.
determine|тодорхойлох|Your effort determines your result.
indicate|заах, харуулах|The results indicate a problem.
identify|илрүүлэх, тодорхойлох|Identify the main idea of the text.
establish|байгуулах|The school was established in 1960.
maintain|хадгалах, хэвээр байлгах|It's hard to maintain good grades.
obtain|олж авах|You can obtain the form online.
occur|тохиолдох|Earthquakes rarely occur here.
respond|хариу өгөх|Please respond to the email.
reduce|бууруулах|We must reduce air pollution.
expand|өргөжүүлэх|The city is expanding quickly.
focus|анхаарах; гол цэг|Focus on the main idea.
factor|хүчин зүйл|Weather is an important factor.
aspect|тал, өнцөг|Consider every aspect of the problem.
approach|хандлага, арга|We need a new approach.
concept|ойлголт|The concept of time is hard to explain.
context|агуулга, нөхцөл|Guess the meaning from the context.
feature|онцлог|This phone has many new features.
function|үүрэг, функц|What is the function of the heart?
impact|нөлөө|Technology has a big impact on our lives.
aim|зорилго; зорих|The aim of this essay is to compare two cities.
policy|бодлого|The school has a new mobile phone policy.
process|үйл явц|Learning a language is a long process.
role|үүрэг|Parents play an important role.
significant|чухал, мэдэгдэхүйц|There was a significant increase in prices.
essential|зайлшгүй чухал|Water is essential for life.
relevant|хамааралтай|Give relevant examples.
obvious|илэрхий|The answer is obvious.
specific|тодорхой|Give a specific example.
similar|төстэй|Our ideas are similar.
various|янз бүрийн|There are various ways to learn.
positive|эерэг|Sport has a positive effect on health.
negative|сөрөг|Too much screen time has negative effects.
conclude|дүгнэх|We can conclude that the plan worked.
summarise|хураангуйлах|Summarise the text in three sentences.`,
  },
];

/** A pack's words, as notes keep them. */
export const packWords = (p: Pack) =>
  p.words.split('\n').map((l) => {
    const [en, mn, ex] = l.split('|');
    return {en, mn, ...(ex ? {ex} : {})};
  });

/** The note a pack becomes: «11-р анги · Хүн, зан чанар». */
export const packTitle = (p: Pack) => `${GRADE} · ${p.title}`;
