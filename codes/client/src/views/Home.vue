<template>
    <v-container fluid class="pa-0" id="container"
        @keydown.ctrl.enter.stop.prevent="HandleAdd"
        @keydown.meta.enter.stop.prevent="HandleAdd"
        @keydown="handleTypeShortcut"
    >
        <v-row no-gutters>
            <v-col cols="12" md="8" class="pa-0">
                <div id="left-bg" class="position-relative display-flex align-center justify-center flex-wrap">
                    <div id="recto-verso">
                        <v-card width="42%" class="recto-card rounded-xl pa-4 elevation-4 overflow-y-auto hide-scroll-bar">
                            <v-card-title class="d-flex flex-column ga-1">
                                <div class="d-flex align-center justify-space-between ga-2" style="width: 100%; min-width: 0;">
                                    <v-menu v-if="workspaceMode === 'notebook'" :disabled="currCard.length > 0 || alertStore.loading">
                                    <template #activator="{ props }">
                                        <v-chip
                                            v-bind="props"
                                            color="indigo-darken-1"
                                            variant="tonal"
                                            prepend-icon="mdi-notebook"
                                            :disabled="currCard.length > 0 || alertStore.loading"
                                            :style="{ width: isDesktop ? '77%' : '100%', minWidth: '0' }"
                                        >
                                            <span class="text-truncate d-inline-block" style="max-width: 100%;">{{ wordStore.currentNotebook?.name }}</span>
                                        </v-chip>
                                    </template>

                                    <v-list density="compact">
                                        <v-list-item v-for="notebook in wordStore.notebooks" :key="notebook.id" :active="notebook.id === wordStore.currentNotebook?.id" @click="quickSelectNotebook(notebook)">
                                            <template #prepend>
                                                <v-icon> {{ notebook.id === wordStore.currentNotebook?.id ? 'mdi-check' : 'mdi-notebook-outline' }} </v-icon>
                                            </template>

                                            <v-list-item-title class="text-truncate">
                                                {{ notebook.name }}
                                            </v-list-item-title>
                                        </v-list-item>
                                    </v-list>
                                    </v-menu>

                                    <v-menu v-else :disabled="alertStore.loading">
                                    <template #activator="{ props }">
                                        <v-chip v-bind="props" color="amber-darken-3" variant="tonal" prepend-icon="mdi-note-text-outline" :style="{ width: isDesktop ? '77%' : '100%', minWidth: '0' }">
                                            <span class="text-truncate d-inline-block" style="max-width: 100%;">{{ noteStore.currentNote?.name }}</span>
                                        </v-chip>
                                    </template>
                                    <v-list density="compact">
                                        <v-list-item v-for="note in noteStore.notes" :key="note.id" :active="note.id === noteStore.currentNote?.id" @click="quickSelectNote(note)">
                                            <template #prepend><v-icon>{{ note.id === noteStore.currentNote?.id ? 'mdi-check' : 'mdi-note-outline' }}</v-icon></template>
                                            <v-list-item-title>{{ note.name }}</v-list-item-title>
                                        </v-list-item>
                                    </v-list>
                                    </v-menu>

                                    <v-tooltip v-if="isDesktop" location="end" :open-on-hover="true" :open-on-focus="true" max-width="340">
                                    <template #activator="{ props }">
                                        <v-btn v-bind="props" icon="mdi-information-outline" variant="text" density="comfortable" color="cyan-darken-4" aria-label="Keyboard shortcuts" />
                                    </template>
                                    <div class="shortcut-tooltip">
                                        <div class="font-weight-bold mb-2">Keyboard shortcuts</div>
                                        <div><span>Add word</span><strong>{{ primaryShortcut }} + {{ enterKey }}</strong></div>
                                        <div><span>Switch input field</span><strong>{{ optionShortcut }} + {{ enterKey }}</strong></div>
                                        <div><span>Active / Passive</span><strong>{{ optionShortcut }} + 1 / 2</strong></div>
                                        <v-divider class="my-2" />
                                        <div><span>Confirm duplicate</span><strong>{{ primaryShortcut }} + {{ enterKey }}</strong></div>
                                        <div><span>Cancel duplicate</span><strong>{{ primaryShortcut }} + {{ backspaceKey }}</strong></div>
                                    </div>
                                    </v-tooltip>
                                </div>

                                <v-divider :thickness="0.5" length="100%" class="mb-6 border-opacity-100"></v-divider>
                            </v-card-title>
                            <v-card-text>
                                <v-textarea
                                    ref="rectoInput"
                                    density="compact"
                                    label="Enter the word on the recto"
                                    variant="underlined"
                                    hide-details
                                    single-line
                                    :auto-grow="isDesktop"
                                    :rows="4"
                                    :max-rows="isDesktop ? null : 4"
                                    color="cyan-darken-4"
                                    clearable
                                    v-model="rectoText"
                                    @keydown.alt.enter.prevent="focusVerso"
                                ></v-textarea>
                            </v-card-text>
                        </v-card>
                        <v-card width="42%" class="verso-card rounded-xl pa-4 elevation-4 overflow-y-auto hide-scroll-bar">
                            <v-card-title class="d-flex flex-column ga-1">
                                <div class="d-flex flex-column">
                                    <div id="verso-title">
                                        <div style="display: inline-block;">
                                            <v-radio-group :disabled="alertStore.loading" density="comfortable" inline :hide-details="true" v-model="type">
                                                <v-radio label="active" value="active"></v-radio>
                                                <v-radio label="passive" value="passive"></v-radio>
                                            </v-radio-group>
                                        </div>
                                        <transition name="fly-in-left">
                                            <div style="display: inline-block;" v-show="type && normalizedRectoText && normalizedVersoText">
                                                <v-btn @click="HandleAdd" rounded="xl" size="small" color="black" :disabled="alertStore.loading || exactDuplicateExists">Add</v-btn>
                                            </div>
                                        </transition>
                                    </div>
                                    <v-chip v-if="exactDuplicateExists" color="red" text-color="white" class="align-self-center">Exact duplicate found</v-chip>
                                    <v-alert v-if="entryError" type="error" density="compact" variant="tonal" class="mt-2">{{ entryError }}</v-alert>
                                </div>
                                <v-divider :thickness="0.5" length="100%" class="mb-6 border-opacity-100"></v-divider>
                            </v-card-title>
                            <v-card-text>
                                <v-textarea
                                    ref="versoInput"
                                    density="compact"
                                    label="enter the explanation on the verso"
                                    variant="underlined"
                                    hide-details
                                    single-line
                                    :auto-grow="isDesktop"
                                    :rows="4"
                                    :max-rows="isDesktop ? null : 4"
                                    color="cyan-darken-4"
                                    clearable
                                    v-model="versoText"
                                    @keydown.alt.enter.prevent="focusRecto"
                                ></v-textarea>
                                <v-btn :disabled="alertStore.loading" class="mt-2" color="black" v-show="rectoText.trim() && versoText.trim()" @click="Swap" block>Swap the front and back</v-btn>
                            </v-card-text>
                        </v-card>
                    </div>
                </div>
            </v-col>
            <v-col cols="12" md="4" class="pa-2">
                <div id="right-bg" class="my-4 rounded-xl">
                    <div id="main-region" class="overflow-y-scroll hide-scroll-bar">
                        <!-- 背单词界面 -->
                        <div v-if="currCard.length > 0">
                            <div class="d-flex align-center mb-2">
                                <v-btn width="33%" prepend-icon="mdi-backspace-outline" variant="tonal" color="cyan-darken-4" @click="BackToTab" :disabled="alertStore.loading">Back</v-btn>
                                
                                <div class="d-flex align-center ga-2 text-medium-emphasis flex-grow-1 justify-center">
                                    <v-icon icon="mdi-timer-outline" />
                                    <span class="font-weight-medium">{{ studyTimeText }}</span>
                                </div>
                            </div>

                            <wordCard 
                            :cardType="cardCurrType"
                            :learnStatus="learnStatus"
                            :word="currCard"
                            :reversedWord="reversedWordFlag"
                            @nextCard="NextCard"
                            ></wordCard>
                        </div>
                        <!-- 单词表界面 -->
                        <NoteBook v-else-if="showNotebook" :source="workspaceMode" @backToTab="BackToTab"></NoteBook>
                        <!-- 主界面 -->
                        <div v-else class="d-flex flex-column" style="height: 100%;">
                            <!-- 选项卡 -->
                            <v-card v-if="workspaceMode === 'note'" elevation="4" class="pa-5">
                                <div class="d-flex align-center ga-2 mb-3">
                                    <v-icon icon="mdi-note-text-outline" color="amber-darken-3" />
                                    <span class="text-h6 text-truncate">{{ noteStore.currentNote?.name }}</span>
                                </div>
                                <p class="text-body-1 mb-1">{{ noteStore.words.length }} saved words</p>
                                <p class="text-body-2 text-medium-emphasis mb-0">
                                    {{ noteStore.words.filter(word => word.type === 'active').length }} active ·
                                    {{ noteStore.words.filter(word => word.type === 'passive').length }} passive
                                </p>
                                <p class="text-body-2 text-medium-emphasis mt-4 mb-0">These words are saved for later and are not in your review queue.</p>
                            </v-card>
                            <v-card v-else elevation="4">
                                <v-tabs color="primary" v-model="tab" align-tabs="center">
                                    <v-tab value="a">Active Words</v-tab>
                                    <v-tab value="p">Passive Words</v-tab>
                                </v-tabs>

                                <v-divider></v-divider>

                                <v-window v-model="tab">
                                    <v-window-item value="a">
                                        <v-card class="pa-5">
                                            <div v-if="wordStore && wordStore.activeWordsStruct.wordsToLearnCount > 0">
                                                <StartButton @init="InitReviewQueue('active,new')" preIcon="mdi-pen" color="purple-darken-2" :loading="alertStore.loading">NEW: {{ wordStore.activeWordsStruct.wordsToLearnCount + " words" }} </StartButton>
                                            </div>
                                            <div v-else>
                                                <StartButton preIcon="mdi-pen" color="grey" :loading="alertStore.loading">No new words</StartButton>
                                            </div>

                                            <div v-if="wordStore && wordStore.activeWordsStruct.wordsToReviewCount > 0">
                                                <StartButton @init="InitReviewQueue('active,review')" preIcon="mdi-refresh" color="lime-darken-3" :loading="alertStore.loading">TO REVIEW: {{ wordStore.activeWordsStruct.wordsToReviewCount + " words" }} </StartButton>
                                            </div>
                                            <div v-else>
                                                <StartButton preIcon="mdi-refresh" color="grey" :loading="alertStore.loading">No words to review</StartButton>
                                            </div>

                                            <ReviewLevelGrid v-if="wordStore.activeWordsStruct.wordsToReviewCount > 0" class="mt-3"
                                                :counts="wordStore.activeWordsStruct.wordsToReviewCountByLevel"
                                                :loading="alertStore.loading"
                                                @start="level => InitReviewQueue('active,review', level)" />
                                        </v-card>
                                    </v-window-item>
                                    <v-window-item value="p">
                                        <v-card class="pa-5">
                                            <div v-if="wordStore && wordStore.passiveWordsStruct.wordsToLearnCount > 0">
                                                <StartButton @init="InitReviewQueue('passive,new')" preIcon="mdi-pen" color="purple-darken-2" :loading="alertStore.loading">NEW: {{ wordStore.passiveWordsStruct.wordsToLearnCount + " words" }} </StartButton>
                                            </div>
                                            <div v-else>
                                                <StartButton preIcon="mdi-pen" color="grey" :loading="alertStore.loading">No new words</StartButton>
                                            </div>

                                            <div v-if="wordStore && wordStore.passiveWordsStruct.wordsToReviewCount > 0">
                                                <StartButton @init="InitReviewQueue('passive,review')" preIcon="mdi-refresh" color="lime-darken-3" :loading="alertStore.loading">TO REVIEW: {{ wordStore.passiveWordsStruct.wordsToReviewCount + " words" }} </StartButton>
                                            </div>
                                            <div v-else>
                                                <StartButton preIcon="mdi-refresh" color="grey" :loading="alertStore.loading">No words to review</StartButton>
                                            </div>

                                            <ReviewLevelGrid v-if="wordStore.passiveWordsStruct.wordsToReviewCount > 0" class="mt-3"
                                                :counts="wordStore.passiveWordsStruct.wordsToReviewCountByLevel"
                                                :loading="alertStore.loading"
                                                @start="level => InitReviewQueue('passive,review', level)" />
                                        </v-card>
                                    </v-window-item>
                                </v-window>
                            </v-card>
                            <!-- 选项卡下面 -->
                            <div style="flex: 1 1 0;" class="d-flex flex-column justify-end align-center">
                                <!-- 笔记本管理 -->
                                <div v-if="workspaceMode === 'notebook'" class="d-flex align-center" style="width: 100%;">
                                    <v-btn @click="ChangeNotebook" width="60%" height="50" class="bg-transparent align-self-start elevation-1">
                                        Change Notebook
                                        <template #prepend>
                                            <v-icon color="orange-darken-4" size="x-large">mdi-swap-horizontal</v-icon>
                                        </template>
                                    </v-btn>
                                    <div class="d-flex align-center overflow-hidden" v-if="wordStore && wordStore.currentNotebook">
                                        <v-icon size="x-large">mdi-menu-right</v-icon>
                                        <p class="overflow-hidden text-truncate">{{ wordStore.currentNotebook.name }}</p>
                                    </div>
                                </div>
                                <div v-else class="d-flex align-center" style="width: 100%;">
                                    <v-btn @click="showManageNotesUI = true" width="60%" height="50" class="bg-transparent align-self-start elevation-1" :disabled="alertStore.loading">
                                        Change / manage Notes
                                        <template #prepend><v-icon color="amber-darken-3" size="x-large">mdi-swap-horizontal</v-icon></template>
                                    </v-btn>
                                    <div class="d-flex align-center overflow-hidden">
                                        <v-icon size="x-large">mdi-menu-right</v-icon>
                                        <p class="overflow-hidden text-truncate">{{ noteStore.currentNote?.name }}</p>
                                    </div>
                                </div>
                                <v-btn v-if="workspaceMode === 'notebook'" @click="showManageNotesUI = true" width="100%" class="mb-1 bg-transparent" :disabled="alertStore.loading">
                                    Manage Notes
                                    <template #prepend><v-icon color="amber-darken-3" size="large">mdi-note-multiple-outline</v-icon></template>
                                </v-btn>
                                <!-- 包管理 -->
                                <v-btn v-if="workspaceMode === 'notebook'" @click="ShowImport" width="100%" class="mb-1 bg-transparent">
                                    Import Word Pack
                                    <template #prepend>
                                        <v-icon color="cyan-darken-4" size="large">mdi-package-variant</v-icon>
                                    </template>
                                </v-btn>
                                <v-btn v-if="workspaceMode === 'note'" width="100%" class="mb-1 bg-transparent" @click="goToNotebook">
                                    Go To Notebook
                                    <template #prepend>
                                        <v-icon icon="mdi-notebook-outline" size="large" />
                                    </template>
                                </v-btn>
                                <!-- 笔记本查看和登出 -->
                                <div id="tools-region" class="bg-transparent" style="width: 100%;">
                                    <v-btn width="77%" class="mr-8 bg-transparent" height="50px" @click="HandleViewNoteBook">
                                        {{ workspaceMode === 'note' ? 'View Note' : 'View Notebook' }}
                                        <template #prepend>
                                            <v-icon color="indigo-darken-1" size="large">mdi-notebook-heart</v-icon>
                                        </template>
                                    </v-btn>

                                    <v-btn id="logout-btn" type="button" icon @click="HandleLogout">
                                        <img src="/logout.svg" alt="Log Out" class="logout-icon" />
                                    </v-btn>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </v-col>
        </v-row>
        
        <ChangeNotebookDialog v-model="showChangeNotebookUI" :notebookNumbers="notebookNumbers"/>

        <ManageNotes v-model="showManageNotesUI" @select="enterNote" @deleted="handleNoteDeleted" @applied="handleNoteApplied" />

        <ImportWordPackDialog v-model="showImportUI"/>

        <Confirm v-model="showLogoutConfirm" title="Log Out" message="Are you sure you want to log out?" confirm-text="Confirm" cancel-text="Cancel" @confirm="DoLogout"/>

        <RepeatConfirm v-model="repeatConfirmDialog" :duplicateWords="duplicateWords" :loading="alertStore.loading" @add="Add" @cancel="Close"/>
    </v-container>
</template>

<script setup>
import { computed, onMounted, ref, nextTick, onBeforeUnmount } from 'vue';
import { useDisplay } from 'vuetify';
import { useWordStore, useAlertStore, useAuthStore, useNoteStore } from '@/stores';
import { axiosWrapper } from '../utilities/axios-wrapper';
import StartButton from '@/components/StartButton.vue';
import ReviewLevelGrid from '@/components/ReviewLevelGrid.vue';
import wordCard from '@/components/wordCard.vue';
import Confirm from '@/components/Confirm.vue';
import NoteBook from '@/components/NoteBook.vue';
import ImportWordPackDialog from '@/components/ImportWordPack.vue';
import ChangeNotebookDialog from '@/components/ChangeNotebook.vue';
import RepeatConfirm from '@/components/RepeatConfirm.vue';
import ManageNotes from '@/components/ManageNotes.vue';

const type = ref("active");
const rectoText = ref("");
const versoText = ref("");
const entryError = ref("");
const rectoInput = ref(null);
const versoInput = ref(null);
const tab = ref("a");
const currCard = ref([]);
const cardCurrType = ref("");
const learnStatus = ref("");
const repeatConfirmDialog = ref(false);
const reversedWordFlag = ref(false);
const showLogoutConfirm = ref(false);
const showNotebook = ref(false);
const showImportUI = ref(false);
const importedWordPack = ref(null);
const showChangeNotebookUI = ref(false);
const showManageNotesUI = ref(false);
const workspaceMode = ref('notebook');
const notebookNumbers = ref({});
const studySeconds = ref(0);

const { mdAndUp: isDesktop } = useDisplay();
const platform = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || '';
const isMac = /mac|iphone|ipad/i.test(platform);
const isWindows = /win/i.test(platform);
const primaryShortcut = isMac ? '⌘' : isWindows ? 'Ctrl' : 'Ctrl / ⌘';
const optionShortcut = isMac ? '⌥' : isWindows ? 'Alt' : 'Alt / ⌥';
const enterKey = isMac ? 'Return' : 'Enter';
const backspaceKey = isMac ? '⌫' : 'Backspace';

const wordStore = useWordStore();
const noteStore = useNoteStore();
const alertStore = useAlertStore();
const authStore = useAuthStore();

const normalizedRectoText = computed(() => wordStore.normalizeInputText(rectoText.value));
const normalizedVersoText = computed(() => wordStore.normalizeInputText(versoText.value));
const duplicateWords = computed(() => workspaceMode.value === 'note'
    ? noteStore.words.filter(word => word.type === type.value && wordStore.normalizeInputText(word.word).toLowerCase() === normalizedRectoText.value.toLowerCase())
    : wordStore.findWords(normalizedRectoText.value, type.value));
const exactDuplicateExists = computed(() =>
    duplicateWords.value.some(word => 
        wordStore.normalizeInputText(word.explanation).toLocaleLowerCase() === normalizedVersoText.value.toLocaleLowerCase()
    )
);

let reviewWordLength = 0;

let studyTimer = null;

const studyTimeText = computed(() => {
    const hours = Math.floor(studySeconds.value / 3600);
    const minutes = Math.floor((studySeconds.value % 3600) / 60);
    const seconds = studySeconds.value % 60;

    if (hours > 0)
        return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
});

function startStudyTimer() {
    studySeconds.value = 0;

    clearInterval(studyTimer);

    studyTimer = setInterval(() => {
        studySeconds.value++;
    }, 1000);
}

function stopStudyTimer() {
    clearInterval(studyTimer);
    studyTimer = null;
    studySeconds.value = 0;
}

async function HandleAdd() {
    if (alertStore.loading || !normalizedRectoText.value || !normalizedVersoText.value || exactDuplicateExists.value)
        return;

    if (!normalizedRectoText.value.trim() || !normalizedVersoText.value.trim())
        return;

    // 确认词汇存在与否，如果已存在，就询问是否重复添加
    const existingWord = duplicateWords.value[0];
    if (existingWord) {
        repeatConfirmDialog.value = true;
    }
    else {
        await Add();
    }
}

async function Add(){
    if (alertStore.loading || !normalizedRectoText.value || !normalizedVersoText.value || exactDuplicateExists.value) return;
    entryError.value = '';
    alertStore.setLoading(true);
    try {
        if (workspaceMode.value === 'note') {
            await noteStore.addWord({
                word: normalizedRectoText.value,
                explanation: normalizedVersoText.value,
                type: type.value,
            });
        } else {
            await wordStore.addWord({
                word: normalizedRectoText.value,
                explanation: normalizedVersoText.value,
                type: type.value,
                notebook_id: wordStore.currentNotebook.id,
            });
        }
        Close();

        await nextTick();
        focusRecto();
    } catch (error) {
        console.error('Failed to add word:', error);
        entryError.value = 'Could not save the word. Please try again.';
    } finally {
        alertStore.setLoading(false);
    }
}

function Close(){
    repeatConfirmDialog.value = false;
    rectoText.value = "";
    versoText.value = "";
    type.value = "active";
    entryError.value = '';
}

function Swap(){
    const temp = rectoText.value;
    rectoText.value = versoText.value;
    versoText.value = temp;
}

function focusRecto() {
    rectoInput.value?.focus();
}

function focusVerso() {
    versoInput.value?.focus();
}

function handleTypeShortcut(event) {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.isComposing)
        return;

    if (event.code === 'Digit1' || event.code === 'Digit2') {
        event.preventDefault();
        type.value = event.code === 'Digit1' ? 'active' : 'passive';
    }
}

async function InitReviewQueue(type, level = null) {
    if (typeof type === 'string' && type.match(/^(active|passive),(new|review)$/)) {
        alertStore.setLoading(true);
        try {
            cardCurrType.value = type.split(',')[1] === 'new' ? 'learn' : 'review';
            learnStatus.value = type.split(',')[1];
            wordStore.resetQueue();
            reviewWordLength = wordStore.initReviewQueue(type.split(',')[0], type.split(',')[1], level);
            wordStore.reviewWordLimitPosition = reviewWordLength;
            const nextWord = wordStore.peekCurrent();
            
            currCard.value = await ConbineShowWords(nextWord, wordStore.reviewQueue);
            wordStore.reviewWordCount = 0;

            startStudyTimer();
        } finally {
            alertStore.setLoading(false);
        }
    }
}

async function NextCard() {
    // console.log("进入nextCard");
    alertStore.setLoading(true);
    currCard.value = [{
        id: -1,
        word: "Chargement...",
        explanation: "",
        type: "active",
        level: 0,
        next_review_date: null,
        created_at: "",
        notebook_id: 1,
        __needBtn__: true,
        __isReversed__: false,
        __loadingPlaceholder__: true,
    }];
    try {
        if (cardCurrType.value === 'review') {
            if (cardCurrType.value === 'review' && wordStore.reviewWordCount >= reviewWordLength) {
                cardCurrType.value = 'learn';
            }
        }

        // learn模式下会有记忆窗口，review下没有
        let nextWord = null;
        // console.log("当前的卡片类型", cardCurrType.value)
        if (cardCurrType.value === 'learn') {
            if (!wordStore.isWindowEmpty()) {
                // 现在处于learn模式并且window不空
                // 先判断memory是否复习完了，如果memory看完了就要继续看word队列里的
                // console.log("learn模式下且window不空");
                if (wordStore.isWindowEnd()) {
                    // console.log("memory窗口看完了，继续看word队列，这个时候下一个词汇是从word队列里取出：");
                    nextWord = wordStore.peekCurrent();
                    if (!nextWord) await CloseCard();
                    else currCard.value = await ConbineShowWords(nextWord, wordStore.reviewQueue);
                }
                else {
                    // 如果取出的词汇在前面有同样的word，那么在前面已经看过的部分肯定一起展示了这个当前的词汇，需要跳过本次nextCard
                    nextWord = wordStore.peekMemory();

                    const progressList = wordStore.memoryWindowProgressTempWordList[nextWord.word];

                    if (progressList?.some(w => w.id === nextWord.id && !!w.__isReversed__ === !!nextWord.__isReversed__)) {
                        await NextCard();
                        return;
                    }

                    currCard.value = await ConbineShowWords(nextWord, wordStore.memoryWindow);
                }
            } else {
                // console.log("learn模式下但window空了，直接从word队列里取出单词：");
                nextWord = wordStore.peekCurrent();
                if (!nextWord) await CloseCard();
                else currCard.value = await ConbineShowWords(nextWord, wordStore.reviewQueue);
            }
        }
        else {
            // console.log("当前卡片类型是review，不需要window队列");
            nextWord = wordStore.peekCurrent();
            // console.log("[review]阶段，从review队列取出的下一个词汇：", nextWord, "当前的review队列：", wordStore.reviewQueue);
            if (!nextWord) await CloseCard();
            else {
                const showWords = await ConbineShowWords(nextWord, wordStore.reviewQueue);
                // console.log("[review]阶段，合并展示的词汇：", showWords);
                const reviewQueueRelearnWords = wordStore.reviewQueue.slice(wordStore.reviewWordLimitPosition, wordStore.reviewQueue.length); // 复习队列中需要重新学习的词汇（即之前因为flou或者oublié被放到后面的词汇）
                // console.log("[review]阶段，复习队列中需要重新学习的词汇：", reviewQueueRelearnWords);
                showWords.forEach((word, index, array) => {
                    if (reviewQueueRelearnWords.find(w => w.id === word.id && w.word === word.word && w.explanation === word.explanation)) {
                        // console.log("[review]阶段，这个词汇需要重新学习，我们要把它的needBtn关掉：", word);
                        array[index].__needBtn__ = false;
                    }
                })
                currCard.value = showWords;
            }
        }
    } finally {
        alertStore.setLoading(false);
    }
}

async function ConbineShowWords(motherWord, currentQueue){
    let relatedWords;
    
    if (!motherWord.__isReversed__) {
        relatedWords = wordStore.findRelatedWordsById(motherWord.id);
    } else {
        relatedWords = [motherWord];
    }

    const isReversed = motherWord.__isReversed__;
    reversedWordFlag.value = !!isReversed;

    if (!isReversed) {
        const showWords = relatedWords.map(word => {
            const inCurrentStore = currentQueue.find(w => w.word === word.word && w.explanation === word.explanation);
            return {
                ...word,
                __needBtn__: !!inCurrentStore
            }
        });
        showWords.sort((a, b) => {
            if (a.__needBtn__ === b.__needBtn__) {
                return 0;
            }
            return a.__needBtn__ ? 1 : -1;
        })
        return showWords;
    } else {
        return [motherWord];
    }
}

async function BackToTab() {
    if (workspaceMode.value === 'note') {
        showNotebook.value = false;
        return;
    }

    stopStudyTimer();

    currCard.value = [];
    showNotebook.value = false;
    reviewWordLength = 0;
    wordStore.reviewWordCount = 0;
    cardCurrType.value = "";
    learnStatus.value = "";

    alertStore.setLoading(true);
    try {
        wordStore.resetQueue();
        await wordStore.fetchNotebookAndWords();
    } finally {
        alertStore.setLoading(false);
    }
}

async function CloseCard() {
    alertStore.setLoading(true);
    try {
        if (learnStatus.value === 'new') {
            // 学习新词：需要把记忆窗口中剩余未处理的词汇做一次集中更新
            await wordStore.updateRestMemory();
        } else {
            wordStore.cleanupReviewTemp();
        }

        await BackToTab();
    } finally {
        alertStore.setLoading(false);
    }
}

onMounted(async () => {
    const user = await authStore.getCurrentUser();

    if (!user) return;
    
    await wordStore.fetchNotebookAndWords();

    await nextTick();
    focusRecto();
})

function HandleLogout() {
    showLogoutConfirm.value = true;
}

function DoLogout() {
    authStore.logout();
}

async function ChangeNotebook(){
    if (alertStore.loading) return;

    notebookNumbers.value = {};
    try {
        notebookNumbers.value = await axiosWrapper.post('/notebook/word-number', {
            'notebook_ids': wordStore.notebooks.map(notebook => notebook.id)
        });

        showChangeNotebookUI.value = true;
    } catch (error) {
        console.error("Failed to fetch notebooks:", error);
    }
}

function ShowImport() {
    if (alertStore.loading) return;

    showImportUI.value = true;
}

function HandleViewNoteBook() {
    if (alertStore.loading) return;

    showNotebook.value = true;
}

function enterNote() {
    if (!noteStore.currentNote) return;
    workspaceMode.value = 'note';
    showNotebook.value = false;
    Close();
}

function goToNotebook() {
    workspaceMode.value = 'notebook';
    showNotebook.value = false;
    Close();
}

async function quickSelectNote(note) {
    if (alertStore.loading || note.id === noteStore.currentNote?.id) return;
    try {
        await noteStore.selectNote(note);
        showNotebook.value = false;
        Close();
    } catch (error) {
        console.error('Failed to switch note:', error);
    }
}

function handleNoteDeleted() {
    if (workspaceMode.value === 'note' && !noteStore.currentNote) goToNotebook();
}

async function handleNoteApplied(notebookId) {
    if (wordStore.currentNotebook?.id !== notebookId) return;
    try {
        await wordStore.fetchNotebookAndWords();
    } catch (error) {
        console.error('Failed to refresh notebook words:', error);
    }
}

async function quickSelectNotebook(notebook) {
    if (alertStore.loading || currCard.value.length > 0 || notebook.id === wordStore.currentNotebook?.id)
        return;

    alertStore.setLoading(true);

    try {
        wordStore.currentNotebook = notebook;
        await wordStore.fetchNotebookAndWords();
    }
    finally {
        alertStore.setLoading(false);
    }
}

onBeforeUnmount(() => {
    clearInterval(studyTimer);
});
</script>

<style lang="less" scoped>
#container {
    background-image: url('/desk_image.png');
    background-position: center;
    background-repeat: no-repeat;
    background-size: cover;
}

#left-bg {
    height: 100vh;
    width: 100%;

    #recto-verso {
        position: absolute;
        left: 6%;
        top: 8.3%;
        width: 85%;
        height: 83%;

        display: flex;
        justify-content: space-around;
        align-items: center;
        flex-wrap: wrap;
        gap: 16px;
    }
}

#right-bg {
    height: calc(97vh - 32px);
    max-height: calc(97vh - 32px);
    min-height: calc(65vh + 200px);
    width: 100%;

    background: rgba(255, 255, 255, 0.18);
    backdrop-filter: blur(3px) saturate(60%);
    -webkit-backdrop-filter: blur(18px) saturate(160%);
    border: 1px solid rgba(255, 255, 255, 0.28);
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.14);
    overflow: hidden;
    border-radius: 16px;

    display: flex;
    flex-direction: column;
    justify-content: space-between;

    #main-region {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
    }

    #tools-region {
        height: 50px;
        background-color: #FAFAFA;
        box-shadow: 0px -2px 5px rgba(0, 0, 0, 0.2);

        display: flex;

        #logout-btn {
            margin-left: auto;
            width: 50px;
        }
    }
}

@media (hover: none) and (pointer: coarse) {
    .hide-scroll-bar::-webkit-scrollbar {
        display: none;
    }

    .hide-scroll-bar {
        -ms-overflow-style: none;
        scrollbar-width: none;
    }
}

#verso-title {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;

    p {
        align-self: flex-start;
        font-size: 35px;
    }
}

.logout-icon {
    width: 24px;
    height: 24px;
    object-fit: contain;
    display: block;
    transform: translateX(10%);
}

.shortcut-tooltip {
    min-width: 250px;
    padding: 4px 2px;

    > div:not(:first-child):not(.v-divider) {
        display: flex;
        justify-content: space-between;
        gap: 18px;
        margin-top: 5px;
    }

    strong {
        white-space: nowrap;
    }
}

</style>
<style lang="less" scoped>
.fly-in-left-enter-active,
.fly-in-left-leave-active {
    transition: transform 200ms ease, opacity 200ms ease;
}
.fly-in-left-enter-from,
.fly-in-left-leave-to {
    transform: translateX(-16px);
    opacity: 0;
}
.fly-in-left-enter-to,
.fly-in-left-leave-from {
    transform: translateX(0);
    opacity: 1;
}
</style>

<style lang="less" scoped>
@media (max-width: 960px) {
    #container {
        background-image: url('/mobile_image.png');
        background-position: top center;
    }

    #recto-verso {
        width: 100%;
        height: auto;
        left: 0;
        top: 0;
        padding: 12px;
        justify-content: center;
    }

    #recto-verso .recto-card,
    #recto-verso .verso-card {
        width: 100% !important;
        height: auto !important;
    }
}
@media (min-width: 960px) {
    #recto-verso .recto-card,
    #recto-verso .verso-card {
        height: 100% !important;
    }
}
</style>
