/**
 * French UI strings & document language/direction state (FR LTR / AR RTL).
 *
 * The application UI stays permanently in French. Only the editor document
 * direction (`ltr` / `rtl`) and document language (`fr` / `ar`) switch live.
 */

const DOC_LANGUAGE_KEY = 'docLanguage';
const LEGACY_LANGUAGE_KEY = 'appLanguage';

const strings = {
	// Navbar
	newFile: 'Nouveau',
	open: 'Ouvrir',
	save: 'Enregistrer',
	saveAs: 'Enregistrer sous',
	pdf: 'PDF',
	newDocument: 'Nouveau fichier',
	noChanges: 'Aucune modification',
	unsavedChanges: 'Modifications non enregistrées',
	exportPdf: 'Exporter en PDF',
	paginationView: 'Vue paginée (A4)',
	margins: 'Marges',
	zoomIn: 'Zoom avant',
	zoomOut: 'Zoom arrière',
	resetZoom: 'Réinitialiser',
	docDirectionToggle: 'Basculer la direction du document (FR LTR / AR RTL)',

	// AI sidebar
	aiAssistant: 'Assistant IA',
	aiCheckStatus: 'Vérification de la connexion...',
	aiNotAvailable: 'Ollama non disponible',
	aiNotAvailableDesc: "L'assistant IA nécessite Ollama. Démarrez-le avec :",
	aiRetry: 'Réessayer',
	aiModel: 'Modèle',
	aiLoading: 'Chargement...',
	aiPrompt: 'Prompt',
	aiPromptPlaceholder: 'Décrivez ce que vous voulez générer...',
	aiGenerate: 'Générer',
	aiFixGrammar: 'Corriger',
	aiComplete: 'Compléter',
	aiResult: 'Résultat',
	aiResultPlaceholder: 'Le résultat apparaîtra ici...',
	aiInsert: "Insérer dans l'éditeur",
	aiStatusConnected: 'Connecté ({model})',
	aiStatusDisconnected: 'Déconnecté',
	aiPromptEmpty: 'Veuillez saisir un prompt.',
	aiNotConnected: 'Non connecté à Ollama. Vérifiez que Ollama est lancé.',
	aiSelectTextFix: 'Veuillez sélectionner du texte à corriger.',
	aiSelectTextComplete: 'Veuillez sélectionner du texte à compléter.',
	aiNoContent: 'Aucun contenu à insérer.',

	// Dialogs / editor
	errorOpen: "Erreur lors de l'ouverture du fichier : ",
	errorSave: "Erreur lors de l'enregistrement : ",
	unsavedPrompt: 'Vous avez des modifications non enregistrées. Voulez-vous continuer ?',
	unsavedQuitPrompt: 'Vous avez des modifications non enregistrées. Voulez-vous les enregistrer avant de quitter ?',
	appTitleNew: 'WYSIWYG HTML Editor : Nouveau document',
	editorPlaceholderFr: 'Tapez ou collez votre contenu ici...',
	editorPlaceholderAr: 'اكتب أو الصق المحتوى هنا...'
};

/**
 * Get the current document language ('fr' or 'ar').
 * @returns {'fr'|'ar'}
 */
export function getDocLanguage() {
	const saved = localStorage.getItem(DOC_LANGUAGE_KEY) || localStorage.getItem(LEGACY_LANGUAGE_KEY);
	return saved === 'ar' ? 'ar' : 'fr';
}

/**
 * Persist the document language.
 * @param {'fr'|'ar'} lang
 */
export function setDocLanguage(lang) {
	const normalized = lang === 'ar' ? 'ar' : 'fr';
	localStorage.setItem(DOC_LANGUAGE_KEY, normalized);
	localStorage.removeItem(LEGACY_LANGUAGE_KEY);
}

/**
 * Get the opposite document language.
 * @param {'fr'|'ar'} [current]
 * @returns {'fr'|'ar'}
 */
export function getOtherDocLanguage(current = getDocLanguage()) {
	return current === 'ar' ? 'fr' : 'ar';
}

/**
 * Get the writing direction ('ltr' | 'rtl') for a document language.
 * @param {'fr'|'ar'} [lang]
 * @returns {'ltr'|'rtl'}
 */
export function getDocDirection(lang = getDocLanguage()) {
	return lang === 'ar' ? 'rtl' : 'ltr';
}

/**
 * Get the editor placeholder matching the active document language.
 * @param {'fr'|'ar'} [lang]
 * @returns {string}
 */
export function getEditorPlaceholder(lang = getDocLanguage()) {
	return lang === 'ar' ? strings.editorPlaceholderAr : strings.editorPlaceholderFr;
}

/**
 * Look up a French UI string.
 * @param {string} key
 * @returns {string}
 */
export function t(key) {
	return strings[key] ?? key;
}

// Backwards-compatible aliases
export const getLanguage = getDocLanguage;
export const setLanguage = setDocLanguage;
export const getOtherLanguage = getOtherDocLanguage;
export const getDirection = getDocDirection;
