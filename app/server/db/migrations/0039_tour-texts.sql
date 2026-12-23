ALTER TABLE "tour_translations" DROP COLUMN "terms";
-- Тексты заказчицы (23.12.2026): три программы и новое название четвёртой. Ищем по прежнему названию:
-- если программу уже переименовали в админке, её не трогаем
--> statement-breakpoint
UPDATE "tour_translations" SET "title" = 'Экспресс-экскурсия по выставке', "text" = 'Во время экскурсии гид покажет вам саблю великана, дамские стилеты, нож с открывалкой для бутылок, кинжал бронзового века и многое другое. Вы узнаете про технику стальных брильянтов и эмансипированные дуэли. Этот короткий, но насыщенный обзор коллекции — идеальное дополнение к обеду или групповой поездке.' WHERE "locale" = 'ru' AND "title" = 'Экспресс-экскурсия по выставке';
--> statement-breakpoint
UPDATE "tour_translations" SET "title" = 'Тайны старой таможни', "text" = 'Во время прогулки по старинному зданию таможни вы узнаете об истории дома и услышите забавные истории о курьёзах таможенной службы. Мы покажем редкие исторические документы и фотографии из семейного архива Пауля Лаана, чьё детство прошло в этих стенах в 30-е годы XX века, и поделимся секретами бережной реставрации, благодаря которой здание обрело свой нынешний облик.' WHERE "locale" = 'ru' AND "title" = '«Тайны старой таможни»';
--> statement-breakpoint
UPDATE "tour_translations" SET "title" = 'Вся история Палдиски за 30 минут', "text" = 'Всего за полчаса в уютных стенах старинной таможни гид проведёт вас через главные вехи истории Палдиски, иллюстрируя рассказ редкими архивными снимками, картами и другими изображениями на большом экране. Идеальное дополнение к визиту группы с плотным графиком.' WHERE "locale" = 'ru' AND "title" = 'История Палдиски: экспресс-обзор';
--> statement-breakpoint
UPDATE "tour_translations" SET "title" = 'Экскурсия по полуострову Пакри' WHERE "locale" = 'ru' AND "title" = 'Экскурсия по Палдиски и полуострову Пакри';
--> statement-breakpoint
UPDATE "tour_translations" SET "title" = 'Näituse kiirekskursioon', "text" = 'Ekskursiooni ajal näitab giid teile hiiglase mõõka, daamide stilette, pudeliavajaga nuga, pronksiaja pistoda ja palju muud. Saate teada terasbriljantide tehnikast ja emantsipeerunud duellidest. See lühike, kuid sisukas ülevaade kollektsioonist on ideaalne lisa lõunale või grupireisile.' WHERE "locale" = 'et' AND "title" = 'Näituse kiirekskursioon';
--> statement-breakpoint
UPDATE "tour_translations" SET "title" = 'Vana tollimaja saladused', "text" = 'Jalutuskäigul vanas tollimajas saate teada maja ajaloost ja kuulete lõbusaid lugusid tolliteenistuse kurioosumitest. Näitame haruldasi ajaloolisi dokumente ja fotosid Paul Laani perekonnaarhiivist, kelle lapsepõlv möödus nende seinte vahel 1930. aastatel, ning jagame hoolika restaureerimise saladusi, tänu millele sai hoone oma praeguse ilme.' WHERE "locale" = 'et' AND "title" = '„Vana tollimaja saladused“';
--> statement-breakpoint
UPDATE "tour_translations" SET "title" = 'Kogu Paldiski ajalugu 30 minutiga', "text" = 'Kõigest poole tunniga juhatab giid teid vana tollimaja hubaste seinte vahel läbi Paldiski ajaloo tähtsamate verstapostide, illustreerides lugu haruldaste arhiivifotode, kaartide ja muude piltidega suurel ekraanil. Ideaalne lisa tiheda ajakavaga grupi külastusele.' WHERE "locale" = 'et' AND "title" = 'Paldiski ajalugu: kiirülevaade';
--> statement-breakpoint
UPDATE "tour_translations" SET "title" = 'Ekskursioon Pakri poolsaarel' WHERE "locale" = 'et' AND "title" = 'Ekskursioon Paldiskis ja Pakri poolsaarel';
--> statement-breakpoint
UPDATE "tour_translations" SET "title" = 'Express tour of the exhibition', "text" = 'During the tour the guide will show you the giant’s sabre, ladies’ stilettos, a knife with a bottle opener, a Bronze Age dagger and much more. You will learn about the steel diamond technique and emancipated duels. This short but packed overview of the collection is a perfect addition to lunch or a group trip.' WHERE "locale" = 'en' AND "title" = 'Express tour of the exhibition';
--> statement-breakpoint
UPDATE "tour_translations" SET "title" = 'Secrets of the Old Customs House', "text" = 'On a walk through the old customs house you will learn about the history of the building and hear amusing stories about the curiosities of the customs service. We will show you rare historical documents and photographs from the family archive of Paul Laan, who spent his childhood within these walls in the 1930s, and share the secrets of the careful restoration that gave the building its present look.' WHERE "locale" = 'en' AND "title" = '“Secrets of the Old Customs House”';
--> statement-breakpoint
UPDATE "tour_translations" SET "title" = 'The whole history of Paldiski in 30 minutes', "text" = 'In just half an hour, within the cosy walls of the old customs house, the guide will take you through the key moments of Paldiski’s history, illustrated with rare archive photos, maps and other images on a big screen. A perfect addition to a visit for a group on a tight schedule.' WHERE "locale" = 'en' AND "title" = 'History of Paldiski: an express overview';
--> statement-breakpoint
UPDATE "tour_translations" SET "title" = 'Tour of the Pakri Peninsula' WHERE "locale" = 'en' AND "title" = 'Tour of Paldiski and the Pakri Peninsula';
