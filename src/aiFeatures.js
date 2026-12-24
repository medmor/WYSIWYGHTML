/**
 * AI Features Module
 * Provides local Ollama AI-powered features for the TipTap WYSIWYG editor
 */

import { t } from './i18n.js';

import {
	checkOllamaConnection,
	getAvailableModels,
	generateCompletion,
	fixGrammarAndStyle,
	generateContent,
	DEFAULT_MODEL
} from './ollamaClient.js';

const OUTPUT_BASE_CLASS = 'bg-base-100 border border-base-300 rounded-lg p-3 min-h-32 overflow-y-auto';

/**
 * AI Features Manager
 * Handles AI sidebar interactions and TipTap editor integration
 */
export class AIFeatures {
	constructor(editor) {
		this.editor = editor;
		this.isConnected = false;
		this.selectedModel = DEFAULT_MODEL;
		this.availableModels = [];
		this.outputElement = null;
		this.promptElement = null;
		this.hasGeneratedContent = false;
	}

	/**
	 * Initialize AI features
	 */
	async initialize() {
		this.sidebarElement = document.getElementById('ai-sidebar');
		this.statusIndicator = document.getElementById('ai-status-indicator');
		this.statusText = document.getElementById('ai-status-text');
		this.alertElement = document.getElementById('ai-ollama-alert');
		this.outputElement = document.getElementById('ai-output');
		this.promptElement = document.getElementById('ai-prompt');

		await this.checkConnection();
		if (this.isConnected) {
			await this.loadModels();
		}
		this.setupEventListeners();
	}

	async checkConnection() {
		this.statusIndicator?.classList.remove('connected', 'disconnected');
		this.statusIndicator?.classList.add('checking');
		if (this.statusText) {
			this.statusText.textContent = t('aiCheckStatus');
		}
		this.hideAlert();

		this.isConnected = await checkOllamaConnection();
		this.updateConnectionStatus();
		return this.isConnected;
	}

	async loadModels() {
		if (this.isConnected) {
			this.availableModels = await getAvailableModels();
			if (this.availableModels.length > 0 && !this.availableModels.includes(this.selectedModel)) {
				this.selectedModel = this.availableModels[0];
			}
			this.updateModelSelector();
			this.updateConnectionStatus();
		}
	}

	updateConnectionStatus() {
		if (this.sidebarElement) {
			this.sidebarElement.classList.toggle('hidden', !this.isConnected);
		}
		if (this.statusIndicator) {
			this.statusIndicator.classList.remove('connected', 'disconnected', 'checking');
		}
		if (this.isConnected) {
			this.statusIndicator?.classList.add('connected');
			if (this.statusText) {
				this.statusText.textContent = t('aiStatusConnected').replace('{model}', this.selectedModel);
			}
			this.hideAlert();
		} else {
			this.statusIndicator?.classList.add('disconnected');
			if (this.statusText) {
				this.statusText.textContent = t('aiStatusDisconnected');
			}
			this.showAlert();
			this.enableActionButtons(false);
		}
	}

	showAlert() {
		if (this.alertElement) {
			this.alertElement.style.display = 'flex';
		}
	}

	hideAlert() {
		if (this.alertElement) {
			this.alertElement.style.display = 'none';
		}
	}

	updateModelSelector() {
		const selector = document.getElementById('ai-model');
		if (selector && this.availableModels.length > 0) {
			selector.innerHTML = this.availableModels
				.map(model => `<option value="${model}">${model}</option>`)
				.join('');
			selector.disabled = false;
			selector.value = this.selectedModel;
			this.enableActionButtons(true);
		}
	}

	enableActionButtons(enable) {
		const buttonIds = ['ai-generate', 'ai-fix-grammar', 'ai-complete'];
		buttonIds.forEach(id => {
			const btn = document.getElementById(id);
			if (btn) btn.disabled = !enable;
		});
	}

	setupEventListeners() {
		document.getElementById('ai-generate')?.addEventListener('click', () => this.handleGenerate());
		document.getElementById('ai-fix-grammar')?.addEventListener('click', () => this.handleFixGrammar());
		document.getElementById('ai-complete')?.addEventListener('click', () => this.handleComplete());
		document.getElementById('ai-insert')?.addEventListener('click', () => this.handleInsert());

		document.getElementById('ai-model')?.addEventListener('change', (e) => {
			this.selectedModel = e.target.value;
			this.updateConnectionStatus();
		});

		document.getElementById('ai-retry-connection')?.addEventListener('click', () => this.refreshConnection());
	}

	/**
	 * Get selected plain text from TipTap editor.
	 * @returns {string}
	 */
	getSelectedText() {
		const { from, to, empty } = this.editor.state.selection;
		if (empty) return '';
		return this.editor.state.doc.textBetween(from, to, '\n');
	}

	/**
	 * Insert text or HTML at cursor position (replaces current selection if non-empty).
	 * @param {string} content
	 */
	insertText(content) {
		this.editor.chain().focus().insertContent(content).run();
	}

	/**
	 * Replace selected text with new content.
	 * @param {string} content
	 */
	replaceSelectedText(content) {
		if (!this.editor.state.selection.empty) {
			this.editor.chain().focus().insertContent(content).run();
		}
	}

	async handleGenerate() {
		const prompt = this.promptElement?.value || document.getElementById('ai-prompt')?.value;

		if (!prompt?.trim()) {
			this.showError(t('aiPromptEmpty'));
			return;
		}
		if (!this.isConnected) {
			this.showError(t('aiNotConnected'));
			return;
		}

		this.showLoading(true);
		this.clearOutput();

		try {
			const selectedText = this.getSelectedText();
			const response = await generateContent(prompt, selectedText, {
				model: this.selectedModel
			});
			this.showOutput(response);
		} catch (error) {
			this.showError(`Erreur : ${error.message}`);
		} finally {
			this.showLoading(false);
		}
	}

	async handleFixGrammar() {
		const selectedText = this.getSelectedText();

		if (!selectedText) {
			this.showError(t('aiSelectTextFix'));
			return;
		}
		if (!this.isConnected) {
			this.showError(t('aiNotConnected'));
			return;
		}

		this.showLoading(true);
		this.clearOutput();

		try {
			const response = await fixGrammarAndStyle(selectedText, {
				model: this.selectedModel
			});
			this.showOutput(response);
		} catch (error) {
			this.showError(`Erreur : ${error.message}`);
		} finally {
			this.showLoading(false);
		}
	}

	async handleComplete() {
		const selectedText = this.getSelectedText();

		if (!selectedText) {
			this.showError(t('aiSelectTextComplete'));
			return;
		}
		if (!this.isConnected) {
			this.showError(t('aiNotConnected'));
			return;
		}

		this.showLoading(true);
		this.clearOutput();

		try {
			const response = await generateCompletion(selectedText, {
				model: this.selectedModel
			});
			this.showOutput(response);
		} catch (error) {
			this.showError(`Erreur : ${error.message}`);
		} finally {
			this.showLoading(false);
		}
	}

	handleClear() {
		this.clearPrompt();
		this.clearOutput();
	}

	handleInsert() {
		const outputEl = this.outputElement || document.getElementById('ai-output');
		const output = outputEl?.innerHTML;

		if (!this.hasGeneratedContent || !output) {
			this.showError(t('aiNoContent'));
			return;
		}

		this.editor.chain().focus().insertContent(output).run();
	}

	async refreshConnection() {
		this.showLoading(true);
		await this.checkConnection();
		await this.loadModels();
		this.showLoading(false);
	}

	showOutput(text) {
		const output = this.outputElement || document.getElementById('ai-output');
		if (output) {
			output.innerHTML = text;
			output.className = OUTPUT_BASE_CLASS;
		}
		this.hasGeneratedContent = true;
		const insertBtn = document.getElementById('ai-insert');
		if (insertBtn) insertBtn.disabled = false;
	}

	showError(message) {
		const output = this.outputElement || document.getElementById('ai-output');
		if (output) {
			output.textContent = message;
			output.className = `${OUTPUT_BASE_CLASS} text-error`;
		}
		this.hasGeneratedContent = false;
	}

	clearOutput() {
		const output = this.outputElement || document.getElementById('ai-output');
		if (output) {
			output.textContent = '';
			output.className = OUTPUT_BASE_CLASS;
		}
		this.hasGeneratedContent = false;
	}

	clearPrompt() {
		const prompt = this.promptElement || document.getElementById('ai-prompt');
		if (prompt) prompt.value = '';
	}

	showLoading(show) {
		const buttons = ['ai-generate', 'ai-fix-grammar', 'ai-complete'];
		buttons.forEach(id => {
			const btn = document.getElementById(id);
			if (btn) btn.disabled = show || !this.isConnected;
		});
		const insertBtn = document.getElementById('ai-insert');
		if (insertBtn) {
			insertBtn.disabled = show || !this.hasGeneratedContent;
		}
	}
}

export default AIFeatures;
