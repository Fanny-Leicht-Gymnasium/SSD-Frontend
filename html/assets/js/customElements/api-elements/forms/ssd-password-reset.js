import { postUserMePassword_Reset } from '../../../api/api.generated.js';
import { FormAPIElement } from '../../form-api-element.js';
import { PHONE_CODE_WORD_COUNT } from '../../../system-constants.js';

class SSDPasswordReset extends FormAPIElement {
  constructor() {
    super();
    this.defaultSubmittext = 'Reset password';
    this.defaultAlertErrors = true;
    this.resetToken = new URLSearchParams(window.location.search).get('pwdResetToken');
  }

  renderForm() {
    this.form.innerHTML = /*html*/`
      <h1><x-trans>user.passwordReset</x-trans></h1>
      <p><x-trans>user.passwordResetInstructions</x-trans></p>
      <div class="field" input-label="Username" trans-lable="user.username" trans-placeholder="user.username">
        <input type="text" id="username" placeholder="Username" autocomplete="username" required>
      </div>
      ${this.resetToken ? '' : /*html*/`
        <div class="phone-code-parts"></div>
      `}
      <div class="field" input-label="New password" trans-lable="user.newPassword" trans-placeholder="user.newPassword">
        <input type="password" id="password" placeholder="New password" autocomplete="new-password" required>
      </div>
      <div class="field" input-label="Confirm password" trans-lable="user.confirmPassword" trans-placeholder="user.confirmPassword">
        <input type="password" id="confirmPassword" placeholder="Confirm password" autocomplete="new-password" required>
      </div>
    `;

    if (!this.resetToken) {
      const partsContainer = this.form.querySelector('.phone-code-parts');
      this.renderPhoneCodeParts();

      partsContainer.addEventListener('input', (event) => {
        const input = event.target;
        if (!(input instanceof HTMLInputElement)) return;
        input.setCustomValidity('');
        if (!input.value.includes('-')) return;

        const inputs = Array.from(partsContainer.querySelectorAll('input'));
        const index = inputs.indexOf(input);
        const splitParts = input.value.split('-');
        if (splitParts.length > PHONE_CODE_WORD_COUNT - index) {
          input.setCustomValidity(`This code has more than ${PHONE_CODE_WORD_COUNT} parts.`);
          input.reportValidity();
          return;
        }

        const values = inputs.map((part) => part.value);
        values.splice(index, 1, ...splitParts);
        inputs.forEach((part, partIndex) => {
          part.value = values[partIndex] || '';
        });

        const nextInput = inputs[index + splitParts.length - 1];
        nextInput?.focus();
      });
    }
  }

  renderPhoneCodeParts(values = []) {
    const partsContainer = this.form.querySelector('.phone-code-parts');
    partsContainer.replaceChildren(...Array.from({ length: PHONE_CODE_WORD_COUNT }, (_, index) => {
      const wordField = document.createElement('div');
      wordField.className = 'field phone-code-word';
      wordField.setAttribute('input-label', `Word ${index + 1}`);
      wordField.setAttribute('trans-lable', 'user.phoneCodeWord');
      wordField.setAttribute('trans-placeholder', 'user.phoneCodeWord');
      wordField.setAttribute('value', String(index + 1));

      const input = document.createElement('input');
      input.type = 'text';
      input.id = `PhoneCodePart${index + 1}`;
      input.className = 'phone-code-part';
      input.placeholder = `Word ${index + 1}`;
      input.autocomplete = index === 0 ? 'one-time-code' : 'off';
      input.required = true;
      input.value = values[index] || '';
      wordField.append(input);
      return wordField;
    }));
  }

  async handleSend(data) {
    const username = String(data.username || '').trim();
    if (!username) {
      return { success: false, error: new Error('Username is required.') };
    }

    if (data.password !== data.confirmPassword) {
      return { success: false, error: new Error('The passwords do not match.') };
    }

    const phoneCodeParts = Array.from(this.form.querySelectorAll('.phone-code-part'))
      .map((input) => input.value.trim());
    if (!this.resetToken && (
      phoneCodeParts.length !== PHONE_CODE_WORD_COUNT ||
      phoneCodeParts.some((part) => !part || part.includes('-'))
    )) {
      return {
        success: false,
        error: new Error(`The phone code must contain ${PHONE_CODE_WORD_COUNT} parts.`)
      };
    }

    try {
      await postUserMePassword_Reset(
        username,
        this.resetToken || undefined,
        {
          pwd: data.password,
          ...(!this.resetToken ? { PhoneCode: phoneCodeParts.join('-') } : {})
        }
      );
      this.result.innerHTML = '<x-trans>user.passwordResetSuccess</x-trans>';
      return { success: true };
    } catch (error) {
      return { success: false, error };
    }
  }
}

customElements.define('ssd-password-reset', SSDPasswordReset);
