/**
 * How-to steps and "watch out" cues for every seed exercise, in English and Hindi.
 * Custom exercises fall back to their own instructions plus the general cues below.
 */
export type Lang = 'en' | 'hi';
type T = Record<Lang, string[]>;
export type Guide = { steps: T; cues: T };

export const GUIDE: Record<string, Guide> = {
  barbell_bench_press: {
    steps: {
      en: [
        'Lie on the bench with your eyes under the bar and feet flat on the floor.',
        'Grip the bar a little wider than your shoulders and unrack it with straight arms.',
        'Lower the bar slowly to the middle of your chest, elbows at about 45°.',
        'Press the bar back up until your arms are straight.',
      ],
      hi: [
        'बेंच पर लेटें, आँखें बार के ठीक नीचे हों और पैर ज़मीन पर सपाट रखें।',
        'बार को कंधों से थोड़ा चौड़ा पकड़ें और सीधे हाथों से रैक से उठाएँ।',
        'बार को धीरे-धीरे छाती के बीच तक लाएँ, कोहनियाँ लगभग 45° पर रहें।',
        'हाथ सीधे होने तक बार को वापस ऊपर धकेलें।',
      ],
    },
    cues: {
      en: [
        'Keep your shoulder blades pulled back and your hips on the bench.',
        "Don't bounce the bar off your chest.",
        'Use a spotter or safety pins for heavy sets.',
      ],
      hi: [
        'कंधों की हड्डियाँ पीछे खींचकर रखें और कूल्हे बेंच से न उठाएँ।',
        'बार को छाती पर पटककर उछालें नहीं।',
        'भारी सेट में स्पॉटर या सेफ्टी पिन ज़रूर इस्तेमाल करें।',
      ],
    },
  },
  incline_db_press: {
    steps: {
      en: [
        'Set the bench to 30–45° and sit back with a dumbbell on each thigh.',
        'Kick the dumbbells up to shoulder level as you lie back.',
        'Press them up over your upper chest until your arms are straight.',
        'Lower slowly until the dumbbells are beside your upper chest.',
      ],
      hi: [
        'बेंच को 30–45° पर सेट करें और दोनों जांघों पर एक-एक डम्बल रखकर बैठें।',
        'पीछे लेटते हुए डम्बल को कंधों के पास ले आएँ।',
        'हाथ सीधे होने तक डम्बल को ऊपरी छाती के ऊपर धकेलें।',
        'धीरे-धीरे नीचे लाएँ जब तक डम्बल ऊपरी छाती के बगल में न आ जाएँ।',
      ],
    },
    cues: {
      en: [
        'Keep your wrists straight, stacked over your elbows.',
        "Don't let the dumbbells crash together at the top.",
        'Keep your feet planted and your back against the pad.',
      ],
      hi: [
        'कलाइयाँ सीधी रखें, कोहनियों के ठीक ऊपर।',
        'ऊपर पहुँचकर डम्बल आपस में टकराएँ नहीं।',
        'पैर ज़मीन पर जमाए रखें और पीठ पैड से सटी रहे।',
      ],
    },
  },
  machine_chest_press: {
    steps: {
      en: [
        'Adjust the seat so the handles are level with the middle of your chest.',
        'Sit with your back flat against the pad and grip the handles.',
        'Push the handles forward until your arms are almost straight.',
        'Bring them back slowly until you feel a stretch in your chest.',
      ],
      hi: [
        'सीट ऐसे सेट करें कि हैंडल छाती के बीच की ऊँचाई पर हों।',
        'पीठ पैड से सटाकर बैठें और हैंडल पकड़ें।',
        'हाथ लगभग सीधे होने तक हैंडल को आगे धकेलें।',
        'छाती में खिंचाव महसूस होने तक धीरे-धीरे वापस लाएँ।',
      ],
    },
    cues: {
      en: [
        "Don't lock your elbows hard at the front.",
        'Keep your shoulders down, away from your ears.',
        'Let the weight return slowly; never let the stack slam.',
      ],
      hi: [
        'आगे पहुँचकर कोहनियों को झटके से लॉक न करें।',
        'कंधे नीचे रखें, कानों की तरफ़ न उचकाएँ।',
        'वज़न धीरे लौटाएँ, प्लेटें आपस में टकराकर न गिरें।',
      ],
    },
  },
  smith_incline_press: {
    steps: {
      en: [
        'Place an incline bench (30–45°) under the Smith bar.',
        'Lie back so the bar lines up with your upper chest.',
        'Unhook the bar by twisting it and lower it to your upper chest.',
        'Press it back up until your arms are straight.',
      ],
      hi: [
        'स्मिथ बार के नीचे इनक्लाइन बेंच (30–45°) रखें।',
        'ऐसे लेटें कि बार ऊपरी छाती की सीध में हो।',
        'बार को घुमाकर हुक से छुड़ाएँ और ऊपरी छाती तक नीचे लाएँ।',
        'हाथ सीधे होने तक वापस ऊपर धकेलें।',
      ],
    },
    cues: {
      en: [
        'Set the safety stops just above your chest before you start.',
        'Keep your elbows slightly tucked, not flared straight out.',
        'Re-hook the bar by twisting before you let go.',
      ],
      hi: [
        'शुरू करने से पहले सेफ्टी स्टॉप छाती से थोड़ा ऊपर सेट करें।',
        'कोहनियाँ थोड़ी अंदर रखें, एकदम बाहर न फैलाएँ।',
        'बार छोड़ने से पहले उसे घुमाकर हुक में वापस फँसाएँ।',
      ],
    },
  },
  push_up: {
    steps: {
      en: [
        'Place your hands on the floor slightly wider than your shoulders.',
        'Step back into a straight line from head to heels.',
        'Lower your chest to just above the floor.',
        'Push back up until your arms are straight.',
      ],
      hi: [
        'हाथ ज़मीन पर कंधों से थोड़ा चौड़े रखें।',
        'पैर पीछे ले जाएँ ताकि सिर से एड़ी तक शरीर एक सीधी रेखा में हो।',
        'छाती को ज़मीन से थोड़ा ऊपर तक नीचे लाएँ।',
        'हाथ सीधे होने तक वापस ऊपर धकेलें।',
      ],
    },
    cues: {
      en: [
        "Don't let your hips sag or pike up.",
        'Keep your elbows at about 45° from your body.',
        'Too hard? Do them with your hands on a bench.',
      ],
      hi: [
        'कमर नीचे न झुकने दें और कूल्हे ऊपर न उठाएँ।',
        'कोहनियाँ शरीर से लगभग 45° पर रखें।',
        'मुश्किल लगे तो हाथ बेंच पर रखकर करें।',
      ],
    },
  },
  db_fly: {
    steps: {
      en: [
        'Lie on a flat bench holding dumbbells above your chest, palms facing each other.',
        'Keep a slight bend in your elbows.',
        'Open your arms out wide in an arc until you feel a chest stretch.',
        'Bring the dumbbells back together over your chest.',
      ],
      hi: [
        'फ्लैट बेंच पर लेटें, डम्बल छाती के ऊपर हों और हथेलियाँ आमने-सामने।',
        'कोहनियों में हल्का मोड़ रखें।',
        'हाथों को चाप (आर्क) में बाहर फैलाएँ जब तक छाती में खिंचाव न लगे।',
        'डम्बल को वापस छाती के ऊपर साथ लाएँ।',
      ],
    },
    cues: {
      en: [
        "Don't go lower than shoulder level; it strains the shoulder.",
        'Keep the elbow bend fixed; this is not a press.',
        'Use lighter weights than you press with.',
      ],
      hi: [
        'कंधे की सीध से नीचे न ले जाएँ, कंधे पर ज़ोर पड़ता है।',
        'कोहनी का मोड़ एक जैसा रखें, इसे प्रेस न बनाएँ।',
        'प्रेस से हल्के डम्बल लें।',
      ],
    },
  },
  pec_deck_fly: {
    steps: {
      en: [
        'Adjust the seat so the handles are at chest height.',
        'Sit with your back on the pad and grip the handles with a slight elbow bend.',
        'Bring the handles together in front of your chest.',
        'Open back slowly until you feel a stretch.',
      ],
      hi: [
        'सीट ऐसे सेट करें कि हैंडल छाती की ऊँचाई पर हों।',
        'पीठ पैड से सटाकर बैठें और कोहनी में हल्का मोड़ रखकर हैंडल पकड़ें।',
        'हैंडल को छाती के सामने साथ लाएँ।',
        'खिंचाव महसूस होने तक धीरे-धीरे वापस खोलें।',
      ],
    },
    cues: {
      en: [
        "Don't let your arms go too far behind your body.",
        'Squeeze your chest for a second when the handles meet.',
        'Keep your back on the pad the whole time.',
      ],
      hi: [
        'हाथों को शरीर से बहुत पीछे न जाने दें।',
        'हैंडल मिलने पर एक सेकंड छाती को कसें।',
        'पूरे समय पीठ पैड से सटी रहे।',
      ],
    },
  },
  cable_crossover_fly: {
    steps: {
      en: [
        'Set both pulleys high and hold a handle in each hand.',
        'Step forward into a split stance and lean slightly forward.',
        'With a slight elbow bend, bring the handles down and together in front of you.',
        'Return slowly until your arms are wide.',
      ],
      hi: [
        'दोनों पुली ऊपर सेट करें और दोनों हाथों में एक-एक हैंडल पकड़ें।',
        'एक पैर आगे रखकर खड़े हों और थोड़ा आगे झुकें।',
        'कोहनी में हल्का मोड़ रखकर हैंडल को नीचे और सामने साथ लाएँ।',
        'धीरे-धीरे हाथ चौड़े होने तक वापस जाएँ।',
      ],
    },
    cues: {
      en: [
        'Keep your chest up and back flat.',
        "Don't let the cables pull your arms back too far.",
        'Move slowly; no jerking.',
      ],
      hi: ['छाती ऊपर और पीठ सीधी रखें।', 'केबल को हाथ बहुत पीछे खींचने न दें।', 'धीरे-धीरे करें, झटका न दें।'],
    },
  },
  deadlift: {
    steps: {
      en: [
        'Stand with the bar over the middle of your feet, feet hip-width apart.',
        'Hinge down and grip the bar just outside your legs.',
        'Brace your core, flatten your back and push the floor away to stand up.',
        'Lower the bar by pushing your hips back, keeping it close to your legs.',
      ],
      hi: [
        'बार पैरों के बीच के ऊपर हो, पैर कूल्हों जितने चौड़े।',
        'कूल्हों से झुककर बार को पैरों के ठीक बाहर पकड़ें।',
        'पेट कसें, पीठ सीधी रखें और ज़मीन को धकेलते हुए खड़े हों।',
        'कूल्हे पीछे ले जाते हुए बार को पैरों के पास से नीचे लाएँ।',
      ],
    },
    cues: {
      en: [
        'Never round your lower back.',
        'Keep the bar touching or very close to your legs.',
        "Don't lean back at the top; just stand tall.",
      ],
      hi: [
        'कमर (लोअर बैक) कभी गोल न करें।',
        'बार पैरों को छूता हुआ या बहुत पास रहे।',
        'ऊपर पहुँचकर पीछे न झुकें, बस सीधे खड़े हों।',
      ],
    },
  },
  pull_up: {
    steps: {
      en: [
        'Hang from the bar with hands slightly wider than your shoulders.',
        'Pull your shoulder blades down and back.',
        'Pull up until your chin is over the bar.',
        'Lower all the way down with control.',
      ],
      hi: [
        'बार को कंधों से थोड़ा चौड़ा पकड़कर लटकें।',
        'कंधों की हड्डियाँ नीचे और पीछे खींचें।',
        'ठुड्डी बार के ऊपर आने तक खुद को ऊपर खींचें।',
        'कंट्रोल के साथ पूरा नीचे आएँ।',
      ],
    },
    cues: {
      en: [
        "Don't swing or kick your legs.",
        'Use the assisted machine or a band if you can’t do full reps yet.',
        'Lower slowly; don’t drop.',
      ],
      hi: [
        'शरीर को झुलाएँ नहीं और पैर न मारें।',
        'पूरे रेप न हों तो असिस्टेड मशीन या बैंड लें।',
        'धीरे-धीरे नीचे आएँ, एकदम से न गिरें।',
      ],
    },
  },
  assisted_pull_up: {
    steps: {
      en: [
        'Choose the assist weight; more weight makes it easier.',
        'Kneel on the pad and grip the handles above you.',
        'Pull up until your chin is over the handles.',
        'Lower slowly until your arms are straight.',
      ],
      hi: [
        'असिस्ट वज़न चुनें, ज़्यादा वज़न से आसान होता है।',
        'पैड पर घुटने रखें और ऊपर के हैंडल पकड़ें।',
        'ठुड्डी हैंडल के ऊपर आने तक ऊपर खींचें।',
        'हाथ सीधे होने तक धीरे-धीरे नीचे आएँ।',
      ],
    },
    cues: {
      en: [
        'Hold the handles before you put your knees on the pad.',
        'Keep your chest up and pull with your back.',
        'Step off carefully at the end of the set.',
      ],
      hi: [
        'पैड पर घुटने रखने से पहले हैंडल पकड़ लें।',
        'छाती ऊपर रखें और पीठ की ताक़त से खींचें।',
        'सेट के बाद संभलकर नीचे उतरें।',
      ],
    },
  },
  lat_pulldown_wide: {
    steps: {
      en: [
        'Sit with your thighs locked under the pad.',
        'Grip the bar wider than your shoulders.',
        'Pull the bar down to your upper chest, leaning back slightly.',
        'Let it rise slowly until your arms are straight.',
      ],
      hi: [
        'बैठें और जांघों को पैड के नीचे फँसा लें।',
        'बार को कंधों से चौड़ा पकड़ें।',
        'थोड़ा पीछे झुकते हुए बार को ऊपरी छाती तक खींचें।',
        'हाथ सीधे होने तक बार को धीरे-धीरे ऊपर जाने दें।',
      ],
    },
    cues: {
      en: [
        'Never pull the bar behind your neck.',
        "Don't swing your body to move the weight.",
        'Lead with your elbows going down to your sides.',
      ],
      hi: [
        'बार को गर्दन के पीछे कभी न खींचें।',
        'वज़न उठाने के लिए शरीर को झुलाएँ नहीं।',
        'कोहनियों को नीचे बगल की तरफ़ लाते हुए खींचें।',
      ],
    },
  },
  seated_cable_row: {
    steps: {
      en: [
        'Sit with your feet on the plate and knees slightly bent.',
        'Grab the handle and sit tall with arms straight.',
        'Pull the handle to your belly, squeezing your shoulder blades.',
        'Let your arms go forward slowly.',
      ],
      hi: [
        'पैर प्लेट पर रखकर बैठें, घुटने हल्के मुड़े हों।',
        'हैंडल पकड़ें और सीधे हाथों के साथ तनकर बैठें।',
        'कंधों की हड्डियाँ दबाते हुए हैंडल को पेट तक खींचें।',
        'हाथों को धीरे-धीरे आगे जाने दें।',
      ],
    },
    cues: {
      en: [
        'Keep your back straight; don’t round forward.',
        "Don't rock back and forth to move the weight.",
        'Keep your shoulders down, away from your ears.',
      ],
      hi: [
        'पीठ सीधी रखें, आगे की तरफ़ गोल न करें।',
        'वज़न खींचने के लिए आगे-पीछे न झूलें।',
        'कंधे नीचे रखें, कानों की तरफ़ न उचकाएँ।',
      ],
    },
  },
  barbell_row: {
    steps: {
      en: [
        'Hold the bar, soften your knees and hinge forward to about 45°.',
        'Let the bar hang below your shoulders.',
        'Pull the bar to your lower ribs.',
        'Lower it slowly until your arms are straight.',
      ],
      hi: [
        'बार पकड़ें, घुटने हल्के मोड़ें और कूल्हों से लगभग 45° आगे झुकें।',
        'बार को कंधों के नीचे लटकने दें।',
        'बार को नीचे की पसलियों तक खींचें।',
        'हाथ सीधे होने तक धीरे-धीरे नीचे लाएँ।',
      ],
    },
    cues: {
      en: [
        'Keep your back flat and core braced.',
        "Don't jerk your torso up to lift the bar.",
        'If your lower back tires, use a chest-supported row instead.',
      ],
      hi: [
        'पीठ सीधी और पेट कसा हुआ रखें।',
        'बार उठाने के लिए धड़ को झटके से ऊपर न करें।',
        'कमर थकने लगे तो चेस्ट-सपोर्टेड रो करें।',
      ],
    },
  },
  one_arm_db_row: {
    steps: {
      en: [
        'Put one hand (or knee and hand) on a bench for support.',
        'Hold a dumbbell in the other hand, arm straight down.',
        'Pull the dumbbell to your hip, elbow close to your body.',
        'Lower it slowly, then switch sides.',
      ],
      hi: [
        'सहारे के लिए एक हाथ (या घुटना और हाथ) बेंच पर रखें।',
        'दूसरे हाथ में डम्बल पकड़ें, हाथ सीधा नीचे।',
        'कोहनी शरीर के पास रखते हुए डम्बल को कूल्हे तक खींचें।',
        'धीरे-धीरे नीचे लाएँ, फिर दूसरी तरफ़ करें।',
      ],
    },
    cues: {
      en: [
        'Keep your back flat and parallel to the floor.',
        "Don't twist your torso to lift the weight.",
        'Do the same reps on both sides.',
      ],
      hi: [
        'पीठ सीधी और ज़मीन के लगभग समानांतर रखें।',
        'वज़न उठाने के लिए धड़ को न मोड़ें।',
        'दोनों तरफ़ बराबर रेप करें।',
      ],
    },
  },
  straight_arm_pulldown: {
    steps: {
      en: [
        'Set the cable high with a straight bar.',
        'Stand back, hinge slightly and hold the bar with straight arms.',
        'Sweep the bar down to your thighs, keeping arms straight.',
        'Let it rise slowly to eye level.',
      ],
      hi: [
        'केबल ऊपर सेट करें और सीधा बार लगाएँ।',
        'थोड़ा पीछे खड़े हों, हल्का झुकें और सीधे हाथों से बार पकड़ें।',
        'हाथ सीधे रखते हुए बार को जांघों तक नीचे लाएँ।',
        'आँखों की ऊँचाई तक धीरे-धीरे ऊपर जाने दें।',
      ],
    },
    cues: {
      en: [
        'Keep a small bend in your elbows, but don’t turn it into a pushdown.',
        'Keep your core tight; don’t arch your back.',
        'Feel it in your lats, not your arms.',
      ],
      hi: [
        'कोहनियों में हल्का मोड़ रखें, पर इसे पुशडाउन न बनाएँ।',
        'पेट कसा रखें, कमर को न मोड़ें।',
        'खिंचाव बगल (लैट्स) में लगे, हाथों में नहीं।',
      ],
    },
  },
  back_squat: {
    steps: {
      en: [
        'Set the bar on your upper back and step out of the rack.',
        'Stand with feet shoulder-width apart, toes slightly out.',
        'Sit down and back until your thighs are about parallel to the floor.',
        'Drive up through your whole foot to stand.',
      ],
      hi: [
        'बार को ऊपरी पीठ पर रखें और रैक से बाहर कदम लें।',
        'पैर कंधों जितने चौड़े, पंजे थोड़े बाहर की तरफ़।',
        'नीचे और पीछे बैठें जब तक जांघें ज़मीन के लगभग समानांतर न हों।',
        'पूरे पैर से ज़ोर लगाकर खड़े हों।',
      ],
    },
    cues: {
      en: [
        'Knees follow your toes; don’t let them cave in.',
        'Keep your chest up and back straight.',
        'Set the safety pins at the right height before heavy sets.',
      ],
      hi: [
        'घुटने पंजों की दिशा में रहें, अंदर की तरफ़ न मुड़ें।',
        'छाती ऊपर और पीठ सीधी रखें।',
        'भारी सेट से पहले सेफ्टी पिन सही ऊँचाई पर लगाएँ।',
      ],
    },
  },
  leg_press: {
    steps: {
      en: [
        'Sit with your back flat and feet shoulder-width on the platform.',
        'Release the safety handles.',
        'Lower the platform until your knees are at about 90°.',
        'Push it back up without locking your knees.',
      ],
      hi: [
        'पीठ सपाट टिकाकर बैठें और पैर प्लेटफ़ॉर्म पर कंधों जितने चौड़े रखें।',
        'सेफ्टी हैंडल खोलें।',
        'घुटने लगभग 90° होने तक प्लेटफ़ॉर्म नीचे लाएँ।',
        'घुटने लॉक किए बिना वापस ऊपर धकेलें।',
      ],
    },
    cues: {
      en: [
        'Never lock your knees at the top.',
        'Don’t let your hips lift off the seat at the bottom.',
        'Lock the safety handles before you get out.',
      ],
      hi: [
        'ऊपर पहुँचकर घुटने कभी लॉक न करें।',
        'नीचे जाते समय कूल्हे सीट से न उठें।',
        'उतरने से पहले सेफ्टी हैंडल लॉक करें।',
      ],
    },
  },
  hack_squat: {
    steps: {
      en: [
        'Stand on the platform with your back and shoulders against the pads.',
        'Place feet shoulder-width, slightly forward on the platform.',
        'Release the safeties and squat down until thighs are about parallel.',
        'Push back up through your whole foot.',
      ],
      hi: [
        'प्लेटफ़ॉर्म पर खड़े हों, पीठ और कंधे पैड से सटे हों।',
        'पैर कंधों जितने चौड़े, प्लेटफ़ॉर्म पर थोड़ा आगे रखें।',
        'सेफ्टी खोलें और जांघें लगभग समानांतर होने तक नीचे बैठें।',
        'पूरे पैर से ज़ोर लगाकर वापस ऊपर आएँ।',
      ],
    },
    cues: {
      en: [
        'Keep your back flat against the pad.',
        'Don’t let your knees cave in.',
        "Don't lock your knees hard at the top.",
      ],
      hi: ['पीठ पैड से सटी रहे।', 'घुटने अंदर की तरफ़ न मुड़ें।', 'ऊपर पहुँचकर घुटने झटके से लॉक न करें।'],
    },
  },
  goblet_squat: {
    steps: {
      en: [
        'Hold one dumbbell vertically against your chest.',
        'Stand with feet shoulder-width apart, toes slightly out.',
        'Squat down, keeping your elbows inside your knees.',
        'Stand back up, pushing through your heels.',
      ],
      hi: [
        'एक डम्बल को खड़ा करके छाती से सटाकर पकड़ें।',
        'पैर कंधों जितने चौड़े, पंजे थोड़े बाहर।',
        'कोहनियाँ घुटनों के अंदर रखते हुए नीचे बैठें।',
        'एड़ियों से ज़ोर लगाकर वापस खड़े हों।',
      ],
    },
    cues: {
      en: [
        'Keep your chest up; the dumbbell helps you stay upright.',
        'Heels stay on the floor.',
        'Go only as low as you can with a flat back.',
      ],
      hi: [
        'छाती ऊपर रखें, डम्बल आपको सीधा रहने में मदद करता है।',
        'एड़ियाँ ज़मीन पर टिकी रहें।',
        'उतना ही नीचे जाएँ जितना पीठ सीधी रखकर जा सकें।',
      ],
    },
  },
  romanian_deadlift: {
    steps: {
      en: [
        'Stand tall holding the bar in front of your thighs.',
        'Soften your knees slightly.',
        'Push your hips back and slide the bar down your legs to mid-shin.',
        'Squeeze your glutes to stand back up.',
      ],
      hi: [
        'बार को जांघों के सामने पकड़कर सीधे खड़े हों।',
        'घुटने हल्के से मोड़ें।',
        'कूल्हे पीछे धकेलें और बार को पैरों के साथ पिंडली के बीच तक नीचे लाएँ।',
        'कूल्हों (ग्लूट्स) को कसते हुए वापस खड़े हों।',
      ],
    },
    cues: {
      en: [
        'Keep your back flat; stop when you feel your hamstrings stretch.',
        'The bar stays close to your legs.',
        "Don't turn it into a squat; knees barely move.",
      ],
      hi: [
        'पीठ सीधी रखें, जांघ के पीछे खिंचाव लगे तो वहीं रुकें।',
        'बार पैरों के पास रहे।',
        'इसे स्क्वाट न बनाएँ, घुटने बहुत कम मुड़ते हैं।',
      ],
    },
  },
  db_lunge: {
    steps: {
      en: [
        'Hold a dumbbell in each hand at your sides.',
        'Take a long step forward.',
        'Lower until your back knee nearly touches the floor.',
        'Push through your front heel to come back up. Switch legs.',
      ],
      hi: [
        'दोनों हाथों में एक-एक डम्बल बगल में पकड़ें।',
        'एक लंबा कदम आगे रखें।',
        'पिछला घुटना ज़मीन को लगभग छूने तक नीचे जाएँ।',
        'आगे वाली एड़ी से ज़ोर लगाकर ऊपर आएँ। फिर पैर बदलें।',
      ],
    },
    cues: {
      en: [
        'Keep your front knee over your foot, not caving in.',
        'Keep your torso upright.',
        'Take a wide enough stance to stay balanced.',
      ],
      hi: [
        'आगे वाला घुटना पैर के ऊपर रहे, अंदर न मुड़े।',
        'धड़ सीधा रखें।',
        'संतुलन के लिए पैरों के बीच पर्याप्त चौड़ाई रखें।',
      ],
    },
  },
  bodyweight_squat: {
    steps: {
      en: [
        'Stand with feet shoulder-width apart.',
        'Reach your arms forward for balance.',
        'Sit down and back as low as is comfortable.',
        'Stand back up, pushing through your whole foot.',
      ],
      hi: [
        'पैर कंधों जितने चौड़े करके खड़े हों।',
        'संतुलन के लिए हाथ सामने फैलाएँ।',
        'जितना आराम से हो सके, नीचे और पीछे बैठें।',
        'पूरे पैर से ज़ोर लगाकर वापस खड़े हों।',
      ],
    },
    cues: {
      en: ['Heels stay down.', 'Knees point the same way as your toes.', 'Keep your chest up.'],
      hi: ['एड़ियाँ ज़मीन पर रहें।', 'घुटने पंजों की दिशा में रहें।', 'छाती ऊपर रखें।'],
    },
  },
  leg_extension: {
    steps: {
      en: [
        'Adjust the seat so your knees line up with the machine’s pivot.',
        'Put the pad on the front of your lower shins.',
        'Straighten your legs to lift the pad.',
        'Lower it slowly.',
      ],
      hi: [
        'सीट ऐसे सेट करें कि घुटने मशीन के घूमने वाले हिस्से की सीध में हों।',
        'पैड को पिंडलियों के निचले सामने हिस्से पर रखें।',
        'पैर सीधे करके पैड ऊपर उठाएँ।',
        'धीरे-धीरे नीचे लाएँ।',
      ],
    },
    cues: {
      en: [
        "Don't swing the weight up.",
        'Hold the handles and keep your hips on the seat.',
        'Use a moderate weight; it loads the knee directly.',
      ],
      hi: [
        'वज़न को झटके से न उठाएँ।',
        'हैंडल पकड़ें और कूल्हे सीट पर टिकाए रखें।',
        'मध्यम वज़न लें, इसमें घुटने पर सीधा भार पड़ता है।',
      ],
    },
  },
  lying_leg_curl: {
    steps: {
      en: [
        'Lie face down with the pad just above your heels.',
        'Hold the handles.',
        'Curl your heels toward your glutes.',
        'Lower slowly until your legs are straight.',
      ],
      hi: [
        'पेट के बल लेटें, पैड एड़ियों के ठीक ऊपर हो।',
        'हैंडल पकड़ें।',
        'एड़ियों को कूल्हों की तरफ़ मोड़कर लाएँ।',
        'पैर सीधे होने तक धीरे-धीरे नीचे लाएँ।',
      ],
    },
    cues: {
      en: [
        'Keep your hips pressed into the pad.',
        'No jerking; control both directions.',
        'Don’t arch your lower back to finish the rep.',
      ],
      hi: [
        'कूल्हे पैड पर दबाए रखें।',
        'झटका न दें, ऊपर-नीचे दोनों तरफ़ कंट्रोल रखें।',
        'रेप पूरा करने के लिए कमर न मोड़ें।',
      ],
    },
  },
  standing_calf_raise: {
    steps: {
      en: [
        'Stand with the balls of your feet on the edge of the step and shoulders under the pads.',
        'Let your heels drop below the step.',
        'Rise up onto your toes as high as you can.',
        'Pause at the top, then lower slowly.',
      ],
      hi: [
        'पंजों का आगे का हिस्सा स्टेप के किनारे पर रखें और कंधे पैड के नीचे।',
        'एड़ियों को स्टेप से नीचे जाने दें।',
        'जितना हो सके पंजों पर ऊपर उठें।',
        'ऊपर एक पल रुकें, फिर धीरे-धीरे नीचे आएँ।',
      ],
    },
    cues: {
      en: [
        'Keep your knees almost straight.',
        "Don't bounce at the bottom.",
        'Use the full range: deep stretch, high squeeze.',
      ],
      hi: [
        'घुटने लगभग सीधे रखें।',
        'नीचे जाकर उछलें नहीं।',
        'पूरी रेंज इस्तेमाल करें: नीचे पूरा खिंचाव, ऊपर पूरा कसाव।',
      ],
    },
  },
  overhead_press: {
    steps: {
      en: [
        'Hold the bar at your collarbones, hands just outside your shoulders.',
        'Squeeze your glutes and brace your core.',
        'Press the bar straight up, moving your head back slightly to clear it.',
        'Finish with the bar over your head, then lower to your collarbones.',
      ],
      hi: [
        'बार को कॉलरबोन पर पकड़ें, हाथ कंधों से थोड़ा बाहर।',
        'कूल्हे और पेट कसें।',
        'बार को सीधे ऊपर धकेलें, रास्ता देने के लिए सिर थोड़ा पीछे करें।',
        'बार सिर के ऊपर पहुँचाएँ, फिर कॉलरबोन तक नीचे लाएँ।',
      ],
    },
    cues: {
      en: [
        "Don't lean back or arch your lower back.",
        'Keep your wrists straight.',
        'Keep your core tight the whole time.',
      ],
      hi: ['पीछे न झुकें और कमर को न मोड़ें।', 'कलाइयाँ सीधी रखें।', 'पूरे समय पेट कसा रखें।'],
    },
  },
  seated_db_press: {
    steps: {
      en: [
        'Sit on an upright bench with a dumbbell at each shoulder.',
        'Keep your back against the pad.',
        'Press the dumbbells up until your arms are straight.',
        'Lower them slowly back to your shoulders.',
      ],
      hi: [
        'सीधी बेंच पर बैठें, दोनों कंधों के पास एक-एक डम्बल।',
        'पीठ पैड से सटाकर रखें।',
        'हाथ सीधे होने तक डम्बल ऊपर धकेलें।',
        'धीरे-धीरे वापस कंधों तक लाएँ।',
      ],
    },
    cues: {
      en: [
        "Don't arch your back off the pad.",
        'Keep your elbows slightly in front of your body.',
        "Don't clank the dumbbells together at the top.",
      ],
      hi: ['कमर मोड़कर पैड से न उठाएँ।', 'कोहनियाँ शरीर से थोड़ा आगे रखें।', 'ऊपर डम्बल आपस में न टकराएँ।'],
    },
  },
  machine_shoulder_press: {
    steps: {
      en: [
        'Adjust the seat so the handles are at shoulder height.',
        'Sit with your back against the pad and grip the handles.',
        'Press up until your arms are almost straight.',
        'Lower slowly to shoulder height.',
      ],
      hi: [
        'सीट ऐसे सेट करें कि हैंडल कंधों की ऊँचाई पर हों।',
        'पीठ पैड से सटाकर बैठें और हैंडल पकड़ें।',
        'हाथ लगभग सीधे होने तक ऊपर धकेलें।',
        'धीरे-धीरे कंधों की ऊँचाई तक नीचे लाएँ।',
      ],
    },
    cues: {
      en: [
        'Keep your back against the pad.',
        "Don't lock your elbows hard at the top.",
        'Keep your shoulders down, not shrugged.',
      ],
      hi: ['पीठ पैड से सटी रहे।', 'ऊपर कोहनियाँ झटके से लॉक न करें।', 'कंधे नीचे रखें, उचकाएँ नहीं।'],
    },
  },
  lateral_raise: {
    steps: {
      en: [
        'Stand holding dumbbells at your sides.',
        'With a slight elbow bend, raise your arms out to the sides.',
        'Stop at shoulder height.',
        'Lower slowly.',
      ],
      hi: [
        'डम्बल बगल में पकड़कर खड़े हों।',
        'कोहनी में हल्का मोड़ रखकर हाथ बगल से ऊपर उठाएँ।',
        'कंधों की ऊँचाई पर रुकें।',
        'धीरे-धीरे नीचे लाएँ।',
      ],
    },
    cues: {
      en: [
        "Don't swing; use light weights.",
        'Don’t shrug your shoulders up to your ears.',
        'Lead with your elbows, not your hands.',
      ],
      hi: [
        'झुलाएँ नहीं, हल्के डम्बल लें।',
        'कंधे कानों तक न उचकाएँ।',
        'हाथों से नहीं, कोहनियों से ऊपर उठाने की सोचें।',
      ],
    },
  },
  cable_lateral_raise: {
    steps: {
      en: [
        'Set the pulley low and stand side-on to it.',
        'Hold the handle with your far hand, across your body.',
        'Raise your arm out to the side to shoulder height.',
        'Lower slowly. Switch sides after the set.',
      ],
      hi: [
        'पुली नीचे सेट करें और मशीन की तरफ़ बगल करके खड़े हों।',
        'दूर वाले हाथ से, शरीर के सामने से हैंडल पकड़ें।',
        'हाथ को बगल से कंधे की ऊँचाई तक उठाएँ।',
        'धीरे-धीरे नीचे लाएँ। सेट के बाद तरफ़ बदलें।',
      ],
    },
    cues: {
      en: [
        'Keep your torso still; don’t lean away to cheat.',
        'Use a light weight and a smooth tempo.',
        'Stop at shoulder height.',
      ],
      hi: [
        'धड़ स्थिर रखें, वज़न उठाने के लिए दूर न झुकें।',
        'हल्का वज़न और एक जैसी रफ़्तार रखें।',
        'कंधे की ऊँचाई पर रुकें।',
      ],
    },
  },
  face_pull: {
    steps: {
      en: [
        'Set a rope on the cable at face height.',
        'Hold the rope ends with palms facing each other and step back.',
        'Pull the rope toward your face, elbows high and out.',
        'Return slowly until your arms are straight.',
      ],
      hi: [
        'केबल पर रस्सी (रोप) चेहरे की ऊँचाई पर लगाएँ।',
        'हथेलियाँ आमने-सामने रखकर रोप के सिरे पकड़ें और पीछे हटें।',
        'कोहनियाँ ऊँची और बाहर रखते हुए रोप को चेहरे की तरफ़ खींचें।',
        'हाथ सीधे होने तक धीरे-धीरे वापस जाएँ।',
      ],
    },
    cues: {
      en: [
        'Pull the rope ends apart as they reach your face.',
        "Don't lean back to move the weight.",
        'Use a light weight; this is a small muscle.',
      ],
      hi: [
        'चेहरे के पास पहुँचते समय रोप के सिरों को अलग-अलग खींचें।',
        'वज़न खींचने के लिए पीछे न झुकें।',
        'हल्का वज़न लें, यह छोटी मांसपेशी है।',
      ],
    },
  },
  reverse_pec_deck: {
    steps: {
      en: [
        'Sit facing the machine with your chest against the pad.',
        'Grip the handles at shoulder height.',
        'Pull your arms back and out until they are in line with your body.',
        'Return slowly.',
      ],
      hi: [
        'मशीन की तरफ़ मुँह करके बैठें, छाती पैड से सटी हो।',
        'हैंडल कंधों की ऊँचाई पर पकड़ें।',
        'हाथों को पीछे और बाहर ले जाएँ जब तक शरीर की सीध में न आ जाएँ।',
        'धीरे-धीरे वापस आएँ।',
      ],
    },
    cues: {
      en: [
        'Keep your chest on the pad.',
        'Keep your arms almost straight.',
        "Don't shrug; squeeze the back of your shoulders.",
      ],
      hi: ['छाती पैड पर टिकी रहे।', 'हाथ लगभग सीधे रखें।', 'कंधे न उचकाएँ, कंधों के पिछले हिस्से को कसें।'],
    },
  },
  barbell_curl: {
    steps: {
      en: [
        'Stand holding the bar with palms facing up, hands shoulder-width.',
        'Keep your elbows at your sides.',
        'Curl the bar up toward your shoulders.',
        'Lower it slowly until your arms are straight.',
      ],
      hi: [
        'हथेलियाँ ऊपर रखकर बार पकड़ें, हाथ कंधों जितने चौड़े।',
        'कोहनियाँ बगल से सटी रहें।',
        'बार को कंधों की तरफ़ मोड़कर ऊपर लाएँ।',
        'हाथ सीधे होने तक धीरे-धीरे नीचे लाएँ।',
      ],
    },
    cues: {
      en: [
        "Don't swing your back to lift the bar.",
        "Keep your elbows still; don't let them drift forward.",
        'Control the way down.',
      ],
      hi: ['बार उठाने के लिए पीठ न झुलाएँ।', 'कोहनियाँ स्थिर रखें, आगे न जाने दें।', 'नीचे लाते समय कंट्रोल रखें।'],
    },
  },
  ez_bar_curl: {
    steps: {
      en: [
        'Hold the EZ bar on the angled grips, palms up.',
        'Keep your elbows at your sides.',
        'Curl the bar up toward your shoulders.',
        'Lower it slowly.',
      ],
      hi: [
        'EZ बार को टेढ़े ग्रिप पर पकड़ें, हथेलियाँ ऊपर।',
        'कोहनियाँ बगल से सटी रहें।',
        'बार को कंधों की तरफ़ मोड़कर ऊपर लाएँ।',
        'धीरे-धीरे नीचे लाएँ।',
      ],
    },
    cues: {
      en: [
        'Easier on the wrists than a straight bar.',
        "Don't swing your body.",
        'Keep your wrists neutral, not bent back.',
      ],
      hi: ['सीधे बार से कलाइयों पर कम ज़ोर पड़ता है।', 'शरीर को झुलाएँ नहीं।', 'कलाइयाँ सीधी रखें, पीछे न मोड़ें।'],
    },
  },
  hammer_curl: {
    steps: {
      en: [
        'Hold dumbbells at your sides with palms facing your body.',
        'Keep your elbows at your sides.',
        'Curl the dumbbells up, keeping palms facing in.',
        'Lower slowly.',
      ],
      hi: [
        'डम्बल बगल में पकड़ें, हथेलियाँ शरीर की तरफ़।',
        'कोहनियाँ बगल से सटी रहें।',
        'हथेलियाँ अंदर की तरफ़ रखते हुए डम्बल ऊपर मोड़ें।',
        'धीरे-धीरे नीचे लाएँ।',
      ],
    },
    cues: {
      en: [
        "Don't swing the dumbbells.",
        "Keep your wrists straight; don't twist them.",
        'Control the way down.',
      ],
      hi: ['डम्बल को झुलाएँ नहीं।', 'कलाइयाँ सीधी रखें, घुमाएँ नहीं।', 'नीचे लाते समय कंट्रोल रखें।'],
    },
  },
  cable_curl: {
    steps: {
      en: [
        'Attach a straight bar to a low pulley.',
        'Stand close and hold the bar with palms up.',
        'Curl the bar toward your shoulders, elbows at your sides.',
        'Lower slowly.',
      ],
      hi: [
        'नीचे की पुली पर सीधा बार लगाएँ।',
        'पास खड़े होकर हथेलियाँ ऊपर रखते हुए बार पकड़ें।',
        'कोहनियाँ बगल में रखते हुए बार को कंधों की तरफ़ मोड़ें।',
        'धीरे-धीरे नीचे लाएँ।',
      ],
    },
    cues: {
      en: [
        'Keep your elbows still.',
        "Don't lean back to finish the rep.",
        'The cable keeps tension all the way; go slow.',
      ],
      hi: ['कोहनियाँ स्थिर रखें।', 'रेप पूरा करने के लिए पीछे न झुकें।', 'केबल पूरे समय तनाव रखता है, धीरे करें।'],
    },
  },
  triceps_pushdown: {
    steps: {
      en: [
        'Set a bar or rope on a high pulley.',
        'Stand tall with your elbows at your sides.',
        'Push down until your arms are straight.',
        'Let it rise slowly to chest height.',
      ],
      hi: [
        'ऊपर की पुली पर बार या रोप लगाएँ।',
        'सीधे खड़े हों, कोहनियाँ बगल से सटी हों।',
        'हाथ सीधे होने तक नीचे धकेलें।',
        'छाती की ऊँचाई तक धीरे-धीरे ऊपर जाने दें।',
      ],
    },
    cues: {
      en: [
        'Only your forearms move; elbows stay pinned.',
        "Don't lean over the weight to push it down.",
        'Squeeze at the bottom for a second.',
      ],
      hi: [
        'सिर्फ़ कलाई से कोहनी तक का हिस्सा हिले, कोहनियाँ एक जगह टिकी रहें।',
        'वज़न धकेलने के लिए उसके ऊपर न झुकें।',
        'नीचे एक सेकंड कसकर रखें।',
      ],
    },
  },
  skull_crusher: {
    steps: {
      en: [
        'Lie on a bench holding the EZ bar over your chest, arms straight.',
        'Keep your upper arms still.',
        'Bend your elbows to lower the bar toward your forehead.',
        'Straighten your arms to press it back up.',
      ],
      hi: [
        'बेंच पर लेटें, EZ बार सीधे हाथों से छाती के ऊपर पकड़ें।',
        'ऊपरी बाँहें स्थिर रखें।',
        'कोहनियाँ मोड़कर बार को माथे की तरफ़ नीचे लाएँ।',
        'हाथ सीधे करके वापस ऊपर ले जाएँ।',
      ],
    },
    cues: {
      en: [
        'Go slow near your head and use a moderate weight.',
        "Don't let your elbows flare out.",
        'Ask for a spotter if you go heavy.',
      ],
      hi: [
        'सिर के पास धीरे चलें और मध्यम वज़न लें।',
        'कोहनियाँ बाहर न फैलने दें।',
        'भारी वज़न हो तो स्पॉटर की मदद लें।',
      ],
    },
  },
  dips: {
    steps: {
      en: [
        'Grip the bars and lift yourself up with straight arms.',
        'Lean slightly forward.',
        'Lower until your elbows are at about 90°.',
        'Push back up until your arms are straight.',
      ],
      hi: [
        'बार पकड़ें और सीधे हाथों से खुद को ऊपर उठाएँ।',
        'थोड़ा आगे झुकें।',
        'कोहनियाँ लगभग 90° होने तक नीचे जाएँ।',
        'हाथ सीधे होने तक वापस ऊपर धकेलें।',
      ],
    },
    cues: {
      en: [
        "Don't go too deep if your shoulders hurt.",
        'Keep your shoulders down, away from your ears.',
        "Don't swing; control each rep.",
      ],
      hi: [
        'कंधों में दर्द हो तो बहुत नीचे न जाएँ।',
        'कंधे नीचे रखें, कानों की तरफ़ न उचकाएँ।',
        'झूलें नहीं, हर रेप कंट्रोल के साथ करें।',
      ],
    },
  },
  overhead_db_extension: {
    steps: {
      en: [
        'Hold one dumbbell with both hands over your head.',
        'Keep your upper arms close to your head.',
        'Bend your elbows to lower the dumbbell behind your head.',
        'Straighten your arms to lift it back up.',
      ],
      hi: [
        'एक डम्बल को दोनों हाथों से सिर के ऊपर पकड़ें।',
        'ऊपरी बाँहें सिर के पास रखें।',
        'कोहनियाँ मोड़कर डम्बल को सिर के पीछे नीचे लाएँ।',
        'हाथ सीधे करके वापस ऊपर उठाएँ।',
      ],
    },
    cues: {
      en: [
        'Keep your core tight; don’t arch your back.',
        "Don't let your elbows flare wide.",
        'Grip the dumbbell firmly; it’s over your head.',
      ],
      hi: [
        'पेट कसा रखें, कमर न मोड़ें।',
        'कोहनियाँ बहुत बाहर न फैलें।',
        'डम्बल को मज़बूती से पकड़ें, वह सिर के ऊपर है।',
      ],
    },
  },
  bench_dip: {
    steps: {
      en: [
        'Sit on the edge of a bench, hands beside your hips.',
        'Slide your hips off the bench, legs out in front.',
        'Bend your elbows to lower your hips toward the floor.',
        'Push back up until your arms are straight.',
      ],
      hi: [
        'बेंच के किनारे बैठें, हाथ कूल्हों के बगल में।',
        'कूल्हे बेंच से आगे खिसकाएँ, पैर सामने फैलाएँ।',
        'कोहनियाँ मोड़कर कूल्हों को ज़मीन की तरफ़ नीचे लाएँ।',
        'हाथ सीधे होने तक वापस ऊपर धकेलें।',
      ],
    },
    cues: {
      en: [
        'Keep your back close to the bench.',
        "Stop at about 90°; don't go deeper.",
        'Bend your knees to make it easier.',
      ],
      hi: [
        'पीठ बेंच के पास रखें।',
        'लगभग 90° पर रुकें, इससे ज़्यादा नीचे न जाएँ।',
        'आसान करना हो तो घुटने मोड़ लें।',
      ],
    },
  },
  plank: {
    steps: {
      en: [
        'Rest on your forearms and toes, elbows under your shoulders.',
        'Make a straight line from head to heels.',
        'Brace your stomach and squeeze your glutes.',
        'Hold and breathe steadily.',
      ],
      hi: [
        'कोहनियों से हाथ और पंजों पर टिकें, कोहनियाँ कंधों के नीचे।',
        'सिर से एड़ी तक शरीर एक सीधी रेखा में रखें।',
        'पेट और कूल्हे कसें।',
        'रुके रहें और लगातार सांस लेते रहें।',
      ],
    },
    cues: {
      en: [
        "Don't let your hips sag or rise up.",
        "Don't hold your breath.",
        'Stop when your form breaks, not when the timer says.',
      ],
      hi: ['कूल्हे न नीचे झुकें, न ऊपर उठें।', 'सांस न रोकें।', 'फ़ॉर्म बिगड़ते ही रुकें, सिर्फ़ टाइमर के भरोसे नहीं।'],
    },
  },
  crunch: {
    steps: {
      en: [
        'Lie on your back, knees bent, feet flat.',
        'Put your hands lightly by your head.',
        'Curl your shoulders off the floor using your abs.',
        'Lower slowly.',
      ],
      hi: [
        'पीठ के बल लेटें, घुटने मुड़े और पैर ज़मीन पर सपाट।',
        'हाथ हल्के से सिर के बगल में रखें।',
        'पेट की ताक़त से कंधों को ज़मीन से ऊपर उठाएँ।',
        'धीरे-धीरे नीचे आएँ।',
      ],
    },
    cues: {
      en: [
        "Don't pull on your neck.",
        'Keep your lower back on the floor.',
        'Breathe out as you curl up.',
      ],
      hi: ['गर्दन को हाथों से न खींचें।', 'कमर ज़मीन से सटी रहे।', 'ऊपर उठते समय सांस बाहर छोड़ें।'],
    },
  },
  hanging_leg_raise: {
    steps: {
      en: [
        'Hang from the bar with straight arms.',
        'Brace your core to stop swinging.',
        'Raise your legs until they are level with your hips.',
        'Lower them slowly.',
      ],
      hi: [
        'सीधे हाथों से बार पर लटकें।',
        'झूलना रोकने के लिए पेट कसें।',
        'पैरों को कूल्हों की ऊँचाई तक ऊपर उठाएँ।',
        'धीरे-धीरे नीचे लाएँ।',
      ],
    },
    cues: {
      en: [
        "Don't swing to get your legs up.",
        'Bend your knees to make it easier.',
        'Curl your pelvis up at the top for more abs work.',
      ],
      hi: [
        'पैर ऊपर लाने के लिए शरीर को झुलाएँ नहीं।',
        'आसान करना हो तो घुटने मोड़ लें।',
        'ऊपर पहुँचकर कूल्हों को थोड़ा ऊपर मोड़ें, पेट पर ज़्यादा काम होगा।',
      ],
    },
  },
  cable_crunch: {
    steps: {
      en: [
        'Kneel below a high pulley holding the rope beside your head.',
        'Keep your hips still.',
        'Crunch down, bringing your elbows toward your knees.',
        'Return slowly.',
      ],
      hi: [
        'ऊपर की पुली के नीचे घुटनों पर बैठें, रोप को सिर के बगल में पकड़ें।',
        'कूल्हे स्थिर रखें।',
        'पेट मोड़ते हुए कोहनियों को घुटनों की तरफ़ लाएँ।',
        'धीरे-धीरे वापस आएँ।',
      ],
    },
    cues: {
      en: [
        "Round your back with your abs; don't just bend at the hips.",
        "Don't pull with your arms.",
        'Keep the weight moderate.',
      ],
      hi: ['पेट से पीठ गोल करें, सिर्फ़ कूल्हों से न झुकें।', 'हाथों से न खींचें।', 'वज़न मध्यम रखें।'],
    },
  },
  kettlebell_swing: {
    steps: {
      en: [
        'Stand with feet wider than hips, kettlebell in front of you.',
        'Hinge and hike the bell back between your legs.',
        'Snap your hips forward to swing it to chest height.',
        'Let it fall back between your legs and repeat.',
      ],
      hi: [
        'पैर कूल्हों से चौड़े, केटलबेल सामने रखें।',
        'कूल्हों से झुकें और बेल को पैरों के बीच पीछे ले जाएँ।',
        'कूल्हों को झटके से आगे करें और बेल को छाती की ऊँचाई तक झुलाएँ।',
        'बेल को वापस पैरों के बीच आने दें और दोहराएँ।',
      ],
    },
    cues: {
      en: [
        "It's a hip hinge, not a squat or a front raise.",
        'Keep your back flat at the bottom.',
        'Keep space around you clear.',
      ],
      hi: [
        'यह कूल्हों का हिंज है, स्क्वाट या हाथों से उठाना नहीं।',
        'नीचे पीठ सीधी रखें।',
        'अपने आसपास की जगह ख़ाली रखें।',
      ],
    },
  },
  treadmill_incline_walk: {
    steps: {
      en: [
        'Start the belt at a slow speed and step on.',
        'Raise the incline to 5–12%.',
        'Walk at a brisk pace, swinging your arms naturally.',
        'Lower the incline and speed before you stop.',
      ],
      hi: [
        'बेल्ट धीमी स्पीड पर चालू करें और ऊपर चढ़ें।',
        'इनक्लाइन 5–12% तक बढ़ाएँ।',
        'तेज़ चाल से चलें, हाथ स्वाभाविक रूप से हिलाएँ।',
        'रुकने से पहले इनक्लाइन और स्पीड कम करें।',
      ],
    },
    cues: {
      en: [
        'Try not to hold the handrails.',
        'Clip on the safety key.',
        'Stand tall; don’t lean into the slope.',
      ],
      hi: [
        'हैंडरेल पकड़कर न चलने की कोशिश करें।',
        'सेफ्टी की (क्लिप) कपड़ों से लगाएँ।',
        'सीधे खड़े रहें, ढलान की तरफ़ ज़्यादा न झुकें।',
      ],
    },
  },
  treadmill_run: {
    steps: {
      en: [
        'Warm up with 3–5 minutes of walking.',
        'Raise the speed to an easy run.',
        'Run with short, light steps under your hips.',
        'Cool down by walking before you stop.',
      ],
      hi: [
        '3–5 मिनट चलकर वार्म-अप करें।',
        'स्पीड बढ़ाकर आराम से दौड़ें।',
        'कूल्हों के नीचे छोटे और हल्के कदम रखें।',
        'रुकने से पहले चलकर कूल-डाउन करें।',
      ],
    },
    cues: {
      en: [
        'Clip on the safety key.',
        "Don't jump off a moving belt.",
        'Stay near the middle of the belt.',
      ],
      hi: ['सेफ्टी की (क्लिप) लगाएँ।', 'चलती बेल्ट से कूदकर न उतरें।', 'बेल्ट के बीच में रहें।'],
    },
  },
  stationary_bike: {
    steps: {
      en: [
        'Set the seat so your knee is slightly bent at the bottom of the pedal.',
        'Hold the handlebars lightly.',
        'Pedal at a steady pace.',
        'Add resistance as you warm up.',
      ],
      hi: [
        'सीट ऐसे सेट करें कि पैडल सबसे नीचे होने पर घुटना हल्का मुड़ा रहे।',
        'हैंडल हल्के से पकड़ें।',
        'एक जैसी रफ़्तार से पैडल चलाएँ।',
        'वार्म-अप होने पर रेज़िस्टेंस बढ़ाएँ।',
      ],
    },
    cues: {
      en: [
        "A seat that's too low strains your knees.",
        'Keep your knees in line with your feet.',
        "Don't rock your hips side to side.",
      ],
      hi: [
        'सीट बहुत नीची हो तो घुटनों पर ज़ोर पड़ता है।',
        'घुटने पैरों की सीध में रहें।',
        'कूल्हों को दाएँ-बाएँ न हिलाएँ।',
      ],
    },
  },
  elliptical: {
    steps: {
      en: [
        'Step onto the pedals and hold the handles.',
        'Start moving the pedals forward.',
        'Push and pull the handles in rhythm with your legs.',
        'Keep a steady pace and stand tall.',
      ],
      hi: [
        'पैडल पर चढ़ें और हैंडल पकड़ें।',
        'पैडल आगे की तरफ़ चलाना शुरू करें।',
        'पैरों की लय के साथ हैंडल आगे-पीछे करें।',
        'एक जैसी रफ़्तार रखें और सीधे खड़े रहें।',
      ],
    },
    cues: {
      en: [
        'Keep your whole foot on the pedal.',
        "Don't lean on the handles.",
        'Add resistance instead of just going faster.',
      ],
      hi: ['पूरा पैर पैडल पर रखें।', 'हैंडल पर वज़न डालकर न झुकें।', 'सिर्फ़ तेज़ चलाने के बजाय रेज़िस्टेंस बढ़ाएँ।'],
    },
  },
  rowing: {
    steps: {
      en: [
        'Strap your feet in and hold the handle with straight arms.',
        'Push with your legs first.',
        'Then lean back slightly and pull the handle to your lower ribs.',
        'Return in reverse: arms, body, then legs.',
      ],
      hi: [
        'पैर स्ट्रैप में बाँधें और सीधे हाथों से हैंडल पकड़ें।',
        'पहले पैरों से धक्का दें।',
        'फिर थोड़ा पीछे झुकें और हैंडल को नीचे की पसलियों तक खींचें।',
        'उल्टे क्रम में लौटें: हाथ, शरीर, फिर पैर।',
      ],
    },
    cues: {
      en: [
        'The power comes mostly from your legs.',
        "Keep your back straight; don't hunch.",
        "Don't yank the handle with your arms.",
      ],
      hi: ['ज़्यादातर ताक़त पैरों से आती है।', 'पीठ सीधी रखें, कुबड़ न बनें।', 'हाथों से हैंडल को झटके से न खींचें।'],
    },
  },
};

/** General cues for custom exercises without their own. */
export const GENERAL_CUES: T = {
  en: [
    'Warm up with a lighter set first.',
    'Move slowly and keep control in both directions.',
    'Stop if you feel sharp pain.',
  ],
  hi: [
    'पहले हल्के वज़न से एक वार्म-अप सेट करें।',
    'धीरे-धीरे करें और ऊपर-नीचे दोनों तरफ़ कंट्रोल रखें।',
    'तेज़ दर्द हो तो तुरंत रुक जाएँ।',
  ],
};

export const UI: Record<Lang, Record<string, string>> = {
  en: {
    how: 'How to do it',
    watch: 'Watch out for',
    muscles: 'Muscles',
    equipment: 'Equipment',
    noHindi: '',
    strain: 'Where you feel the strain',
    legend: 'Red on the body = muscles doing the work. Deep red works hardest.',
    main: 'Main work',
    help: 'Also working',
  },
  hi: {
    how: 'कैसे करें',
    watch: 'किन बातों का ध्यान रखें',
    muscles: 'मांसपेशियाँ',
    equipment: 'उपकरण',
    noHindi: 'इस कस्टम एक्सरसाइज़ के स्टेप्स सिर्फ़ अंग्रेज़ी में हैं।',
    strain: 'ज़ोर कहाँ पड़ता है',
    legend: 'शरीर पर लाल रंग = जिन मांसपेशियों पर ज़ोर पड़ता है। गहरे लाल पर सबसे ज़्यादा।',
    main: 'सबसे ज़्यादा ज़ोर',
    help: 'साथ में काम करती हैं',
  },
};

export const MUSCLE_HI: Record<string, string> = {
  chest: 'छाती',
  back: 'पीठ',
  legs: 'पैर',
  quads: 'जांघ (आगे)',
  hamstrings: 'जांघ (पीछे)',
  glutes: 'कूल्हे',
  calves: 'पिंडली',
  shoulders: 'कंधे',
  'rear delts': 'कंधे (पीछे)',
  biceps: 'बाइसेप्स',
  triceps: 'ट्राइसेप्स',
  forearms: 'कलाई-बाँह',
  core: 'पेट (कोर)',
  abs: 'पेट',
  cardio: 'कार्डियो',
  lats: 'बगल (लैट्स)',
  traps: 'ट्रैप्स',
  'lower back': 'कमर',
};

export function guideFor(
  exerciseId: string,
  lang: Lang,
  fallbackSteps: string[],
): { steps: string[]; cues: string[]; translated: boolean } {
  const g = GUIDE[exerciseId];
  if (g) return { steps: g.steps[lang], cues: g.cues[lang], translated: true };
  return {
    steps: fallbackSteps,
    cues: GENERAL_CUES[lang],
    translated: lang === 'en',
  };
}
