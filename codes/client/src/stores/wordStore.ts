import { defineStore } from 'pinia';
import { reactive, toRaw } from 'vue';
import { axiosWrapper } from '../utilities/axios-wrapper';
import { WordList, WordPayload, WordItem } from '../type';
import dayjs from 'dayjs';
import { useAuthStore } from './authStore';

export const useWordStore = defineStore('word', {
    state: () => ({
        currentNotebook: null as { id: number; name: string, is_default: number } | null,
        notebooks: [] as Array<{ id: number; name: string, is_default: number }>,
        words: [] as WordList,
        activeWordsStruct: {},
        passiveWordsStruct: {},
        reviewQueue: [] as WordList,
        memoryWindow: [] as WordList,
        memoryReviewKey: 0,
        activeWordsReversedWordFlagWhenLearn: {} as Record<string, number>,
        activeWordsProgressTempWordListWhenLearn: {} as Record<string, Array<WordItem>>,
        reviewWordCount: 0, // 用来记录复习队列中已经复习过的单词数量，进而区分第一次复习还是循环复习
        reviewWordLimitPosition: 0,
        maxMemoryWindowLength: 5,
        memoryWindowProgressTempWordList: {} as Record<string, Array<WordItem>>,
        // 为了复习过程中的状态更新设置的临时列表
        reviewActiveWordStatusList: {} as Record<string, number>, // 这里的string是word, explanation的组合，因为要分辨正向词汇的多个意义
        reviewActiveWordReversedStatusList: {} as Record<string, number>,
    }),
    actions: {
        normalizeInputText(value: string) {
            return (value ?? '').replace(/\r\n/g, '\n').trim();
        },
        async fetchNotebookAndWords() {
            const authStore = useAuthStore();
            if (!authStore.user?.id) {
                console.error('User ID is required to fetch words');
                return;
            }

            if (this.currentNotebook === null) {
                // 查询用户的默认笔记本
                const notebooks = await axiosWrapper.get<{ id: number; name: string, is_default: number }[]>(`/user/notebooks`);
                const defaultNotebook = notebooks.find(notebook => notebook.is_default === 1);
                this.currentNotebook = defaultNotebook || notebooks[0] || null;
                this.notebooks = notebooks;
            }

            this.words = await axiosWrapper.get<WordList>(`/word/list?notebook_id=${this.currentNotebook?.id}`);
            this.words = this.words.map(word => ({ ...word, __needBtn__: true, __isReversed__: false }));
            this.rangeWords();
        },
        async addWord(payload: WordPayload) {
            const normalizedPayload = {
                ...payload,
                word: this.normalizeInputText(payload.word),
                explanation: this.normalizeInputText(payload.explanation),
            };

            const newId = await axiosWrapper.post<number>('/word/add', normalizedPayload);

            this.words.push({
                id: newId,
                ...normalizedPayload,
                level: 0,
                next_review_date: null,
                created_at: dayjs().format('YYYY-MM-DD HH:mm:ss'),
                __needBtn__: true,
                __isReversed__: false
            })

            this.rangeWords();
        },
        rangeWords() {
            const activeWords = this.words.filter(word => word.type === 'active');
            const passiveWords = this.words.filter(word => word.type === 'passive');

            const activeWordsToReview = activeWords.filter(word => word.level > 0).filter(word => {
                if (!word.next_review_date) return false;
                return dayjs(word.next_review_date).isBefore(dayjs().add(1, 'day'), 'day');
            });

            const passiveWordsToReview = passiveWords.filter(word => word.level > 0).filter(word => {
                if (!word.next_review_date) return false;
                return dayjs(word.next_review_date).isBefore(dayjs().add(1, 'day'), 'day');
            });

            const activeWordsToReviewByLevel = this.groupWordsByLevel(activeWordsToReview);
            const passiveWordsToReviewByLevel = this.groupWordsByLevel(passiveWordsToReview);

            this.activeWordsStruct = {
                wordsToLearn: activeWords.filter(word => word.level === 0),
                wordsToLearnCount: activeWords.filter(word => word.level === 0).length,
                wordsToReview: activeWordsToReview,
                wordsToReviewCount: activeWordsToReview.length,
                wordsToReviewByLevel: activeWordsToReviewByLevel,
                wordsToReviewCountByLevel: this.countWordsByLevel(activeWordsToReviewByLevel),
            }
            this.passiveWordsStruct = {
                wordsToLearn: passiveWords.filter(word => word.level === 0),
                wordsToLearnCount: passiveWords.filter(word => word.level === 0).length,
                wordsToReview: passiveWordsToReview,
                wordsToReviewCount: passiveWordsToReview.length,
                wordsToReviewByLevel: passiveWordsToReviewByLevel,
                wordsToReviewCountByLevel: this.countWordsByLevel(passiveWordsToReviewByLevel),
            }
        },
        groupWordsByLevel(words: WordList): Record<number, WordList> {
            const groups: Record<number, WordList> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
            for (const word of words) {
                const level = word.level;
                groups[level].push(word);
            }
            return groups;
        },
        countWordsByLevel(groups: Record<number, WordList>): Record<number, number> {
            const counts: Record<number, number> = {};
            for (const level in groups) {
                counts[level] = groups[level].length;
            }
            return counts;
        },
        shuffle<T>(arr: T[]): T[] {
            const a = [...arr];
            for (let i = a.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [a[i], a[j]] = [a[j], a[i]];
            }
            return a;
        },
        getCandidates(type: 'active' | 'passive', mode: 'new' | 'review', level: number | null = null): WordList {
            const struct = type === 'active' ? (this.activeWordsStruct as any) : (this.passiveWordsStruct as any);
            if (!struct) return [];
            if (mode === 'new') return struct.wordsToLearn || [];
            if (level !== null) return struct.wordsToReviewByLevel?.[level] || [];
            return struct.wordsToReview || [];
        },
        buildActiveReverseCandidates(candidates: WordList): WordList {
            const reverseCandidates = candidates.map((word: WordItem) => {
                const raw = toRaw(word);

                return reactive({
                    ...raw,
                    word: raw.explanation,
                    explanation: raw.word,
                    __isReversed__: true,
                }) as WordItem;
            });

            return reverseCandidates.filter((word, index, words) =>
                words.findIndex(reverseCandidate => reverseCandidate.explanation === word.explanation) === index
            );
        },
        initReviewQueue(type: 'active' | 'passive', mode: 'new' | 'review', level: number | null = null) {
            this.rangeWords();
            const candidates = this.getCandidates(type, mode, level);
            let thisTurnWords = [] as WordList;

            if (type === 'active') {
                const forwardCandidates = this.shuffle(candidates).slice(0, 10);
                const reverseCandidates = this.buildActiveReverseCandidates(forwardCandidates);
                thisTurnWords = this.shuffle([...forwardCandidates, ...reverseCandidates]);
            } else {
                thisTurnWords = this.shuffle(candidates).slice(0, 20);
            }

            this.reviewQueue = thisTurnWords;
            if (type === 'active') {
                this.adapteActiveWordReversedWordOrder();
            }
            this.activeWordsReversedWordFlagWhenLearn = {};
            this.reviewActiveWordReversedStatusList = {};
            this.reviewActiveWordStatusList = {};
            this.memoryWindowProgressTempWordList = {};
            this.reviewWordCount = 0;
            this.reviewWordLimitPosition = 0;
            return this.reviewQueue.length;
        },
        adapteActiveWordReversedWordOrder(minDistance: number = 5, maxDistance: number = 10) {
            if (!this.reviewQueue.length) return;

            // 使用初始正向词列表逐个调整，避免移动反向词时漏掉后续正向词。
            const forwardWords = this.reviewQueue.filter(word => !word.__isReversed__);

            for (const current of forwardWords) {
                const currentIndex = this.reviewQueue.indexOf(current);
                if (currentIndex === -1) continue;

                const reversedIndex = this.reviewQueue.findIndex(
                    word => word.__isReversed__ && word.id === current.id
                );

                if (reversedIndex === -1) continue;

                const distance = reversedIndex - currentIndex;
                if (distance >= minDistance && distance <= maxDistance) continue;

                const [reversedItem] = this.reviewQueue.splice(reversedIndex, 1);
                const updatedCurrentIndex = this.reviewQueue.indexOf(current);
                const targetDistance = distance < minDistance ? minDistance : maxDistance;
                const targetIndex = Math.min(
                    updatedCurrentIndex + targetDistance,
                    this.reviewQueue.length
                );

                this.reviewQueue.splice(targetIndex, 0, reversedItem);
            }
        },
        peekCurrent() {
            if (!this.reviewQueue.length) return null;
            return this.reviewQueue[0] ?? null;
        },
        // 重置队列
        resetQueue() {
            this.reviewQueue = [];
            this.memoryWindow = [];

            this.memoryReviewKey = 0;
            this.maxMemoryWindowLength = 5;

            this.activeWordsReversedWordFlagWhenLearn = {};
            this.activeWordsProgressTempWordListWhenLearn = {};
            this.memoryWindowProgressTempWordList = {};

            this.reviewActiveWordReversedStatusList = {};
            this.reviewActiveWordStatusList = {};

            this.reviewWordCount = 0;
            this.reviewWordLimitPosition = 0;
        },
        cleanupReviewTemp() {
            this.reviewActiveWordReversedStatusList = {};
            this.reviewActiveWordStatusList = {};
            this.memoryWindowProgressTempWordList = {};
        },
        async updateWordStatus(word: WordItem, toLevel: number | null = null) {
            if (word.__isReversed__) return;

            const id = word.id;
            const wordData = word.word;
            const newLevel = toLevel !== null ? toLevel : Math.min(word.level + 1, 6);
            let nextReviewDate = word.next_review_date;
            switch (newLevel) {
                case 1:
                    nextReviewDate = dayjs().add(1, 'day').format('YYYY-MM-DD'); // level0 - level 1 24小时后复习
                    break;
                case 2:
                    nextReviewDate = dayjs().add(3, 'day').format('YYYY-MM-DD'); // level1 - level 2 3天后复习
                    break;
                case 3:
                    nextReviewDate = dayjs().add(7, 'day').format('YYYY-MM-DD'); // level2 - level 3 7天后复习
                    break;
                case 4:
                    nextReviewDate = dayjs().add(14, 'day').format('YYYY-MM-DD'); // level3 - level 4 14天后复习
                    break;
                case 5:
                    nextReviewDate = dayjs().add(30, 'day').format('YYYY-MM-DD'); // level4 - level 5 30天后复习
                    break;
                case 6:
                    nextReviewDate = dayjs().add(60, 'day').format('YYYY-MM-DD'); // level5 - level 6 60天后复习
                    break;
                default:
                    nextReviewDate = null;
            }

            await axiosWrapper.patch('/word/update-level', {
                id,
                word: wordData,
                level: newLevel,
                next_review_date: nextReviewDate,
            });

            const idx = this.words.findIndex(w => w.id === id);
            if (idx !== -1) {
                this.words[idx] = { ...this.words[idx], level: newLevel, next_review_date: nextReviewDate };
                this.rangeWords();
            }
        },
        dropFromReviewQueue(word: WordItem) {
            const index = this.reviewQueue.findIndex(w =>
                w.id === word.id &&
                !!w.__isReversed__ === !!word.__isReversed__
            );

            if (index !== -1)
                this.reviewQueue.splice(index, 1);
            else
                console.error(`Word not found in reviewQueue: ${word.word} (${word.explanation})`);
        },
        putToReviewQueue(word: WordItem) {
            const newWord = reactive({ ...word }) as WordItem;
            this.dropFromReviewQueue(word);
            this.reviewQueue.push(newWord);
        },
        async enqueueToWindow(word: WordItem, isNew: Boolean, complex: Boolean = false) {
            const authStore = useAuthStore();
            if (!authStore.user?.id) {
                console.error('User ID is required to enqueue word');
                return;
            }

            const heads: WordItem[] = [];

            // 同一个多义词的额外释义不额外占用基础窗口名额
            if (complex && this.maxMemoryWindowLength >= 5) {
                const existingIndex = this.memoryWindow.findIndex(
                    item =>
                        item.word === word.word &&
                        item.type === word.type &&
                        item.notebook_id === word.notebook_id &&
                        !!item.__isReversed__ === !!word.__isReversed__
                );

                if (existingIndex !== -1) {
                    this.maxMemoryWindowLength++;
                }
            }

            // 窗口已满时，移除最旧单词的整组释义
            if (
                this.memoryWindow.length >= this.maxMemoryWindowLength &&
                isNew
            ) {
                const oldestWord = this.memoryWindow[0];

                const isSameOldestGroup = (item: WordItem) =>
                    item.word === oldestWord.word &&
                    item.type === oldestWord.type &&
                    item.notebook_id === oldestWord.notebook_id &&
                    !!item.__isReversed__ === !!oldestWord.__isReversed__;

                const removedWords = this.memoryWindow.filter(isSameOldestGroup);

                this.memoryWindow = this.memoryWindow.filter(
                    item => !isSameOldestGroup(item)
                );

                heads.push(...removedWords);

                // 收回该多义词曾经增加的额外窗口名额
                this.maxMemoryWindowLength = Math.max(
                    5,
                    this.maxMemoryWindowLength - Math.max(0, removedWords.length - 1)
                );
            }

            const newWord = reactive({ ...word }) as WordItem;
            this.memoryWindow.push(newWord);

            // 处理所有被移出窗口的释义
            for (const head of heads) {
                if (head.__isReversed__) {
                    this.activeWordsReversedWordFlagWhenLearn[head.explanation] = 1;

                    const pendingWords =
                        this.activeWordsProgressTempWordListWhenLearn[head.explanation];

                    if (pendingWords?.length) {
                        await Promise.all(
                            pendingWords.map(w => this.updateWordStatus(w))
                        );

                        delete this.activeWordsProgressTempWordListWhenLearn[
                            head.explanation
                        ];
                    }
                }
                else if (head.type === 'active') {
                    if (
                        this.activeWordsReversedWordFlagWhenLearn[head.word] !== 1
                    ) {
                        if (!this.activeWordsProgressTempWordListWhenLearn[head.word]) {
                            this.activeWordsProgressTempWordListWhenLearn[head.word] = [];
                        }

                        this.activeWordsProgressTempWordListWhenLearn[head.word].push(
                            head
                        );
                    }
                    else {
                        await this.updateWordStatus(head);
                    }
                }
                else if (head.type === 'passive') {
                    await this.updateWordStatus(head);
                }
            }
        },
        isWindowEmpty() {
            return this.memoryWindow.length === 0;
        },
        isWindowEnd() {
            const result = this.memoryReviewKey >= this.memoryWindow.length;

            if (result) {
                this.memoryReviewKey = 0;
                this.memoryWindowProgressTempWordList = {};
            }

            return result;
        },
        peekMemory() {
            if (this.memoryReviewKey < 0 || this.memoryReviewKey >= this.memoryWindow.length)
                return null;

            const word = this.memoryWindow[this.memoryReviewKey++];

            return word;
        },
        moveBackToReviewQueue(word: WordItem) {
            const isSameGroup = (item: WordItem) =>
                item.word === word.word
                && item.type === word.type
                && item.notebook_id === word.notebook_id
                && !!item.__isReversed__ === !!word.__isReversed__;

            // 把单词存入 reviewQueue
            const newWord = reactive({ ...word }) as WordItem;
            this.reviewQueue.push(newWord);


            // 找到并移除 memoryWindow 的单词

            const removedIndex = this.memoryWindow.findIndex(w => w.id === word.id && w.word === word.word && w.explanation === word.explanation && !!w.__isReversed__ === !!word.__isReversed__);

            if (removedIndex !== -1) {
                // 移除之前还有同组词，说明当前词占用了一个多义词扩展名额
                const usedExtraSlot = this.memoryWindow.some((item, index) => index !== removedIndex && isSameGroup(item));

                if (removedIndex < this.memoryReviewKey) {
                    this.memoryReviewKey--;
                }

                this.memoryWindow.splice(removedIndex, 1);

                if (usedExtraSlot) {
                    this.maxMemoryWindowLength = Math.max(5, this.maxMemoryWindowLength - 1);
                }
            }

            this.memoryReviewKey = Math.max(0, Math.min(this.memoryReviewKey, this.memoryWindow.length));

            if (this.memoryWindowProgressTempWordList[word.word]) {
                this.memoryWindowProgressTempWordList[word.word] = this.memoryWindowProgressTempWordList[word.word].filter(w => w.explanation !== word.explanation);
                if (this.memoryWindowProgressTempWordList[word.word].length === 0) {
                    delete this.memoryWindowProgressTempWordList[word.word];
                }
            }
        },
        async updateRestMemory() {
            const authStore = useAuthStore();
            if (!authStore.user?.id) {
                console.error('User ID is required to update memory words');
                return;
            }

            const updateTasks: Array<Promise<void>> = [];

            if (this.memoryWindow.length > 0) {
                updateTasks.push(...this.memoryWindow.map(word => this.updateWordStatus(word)));
            }

            if (!!this.activeWordsProgressTempWordListWhenLearn) {
                for (const key in this.activeWordsProgressTempWordListWhenLearn) {
                    const wordList = this.activeWordsProgressTempWordListWhenLearn[key];
                    if (wordList && wordList.length > 0) {
                        updateTasks.push(...wordList.map(word => this.updateWordStatus(word)));
                    }
                }
            }

            await Promise.all(updateTasks);
        },
        findRelatedWordsById(id: number) {
            const motherWord = this.words.find(w => w.id === id);
            if (!motherWord) return [] as WordList;

            const normalizedWord = this.normalizeInputText(motherWord.word).toLowerCase();

            return this.words.filter(w =>
                this.normalizeInputText(w.word).toLowerCase() === normalizedWord &&
                w.type === motherWord.type &&
                w.notebook_id === motherWord.notebook_id
            );
        },
        findWords(word: string, type: 'active' | 'passive') {
            const normalizedWord = this.normalizeInputText(word).toLowerCase();
            return this.words.filter(w => this.normalizeInputText(w.word).toLowerCase() === normalizedWord && w.type === type);
        },
        findWord(word: string, type: 'active' | 'passive') {
            return this.findWords(word, type)[0];
        }
    }
});
