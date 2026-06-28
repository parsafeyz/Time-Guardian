(function() {
  let currentStep = 'delay';
  let deterrentSentence = '';
  let siteUrl = '';

  const elements = {
    delayStep: document.getElementById('delayStep'),
    deterrentStep: document.getElementById('deterrentStep'),
    passwordStep: document.getElementById('passwordStep'),
    successStep: document.getElementById('successStep'),
    delayTimer: document.getElementById('delayTimer'),
    deterrentSentence: document.getElementById('deterrentSentence'),
    deterrentInput: document.getElementById('deterrentInput'),
    deterrentError: document.getElementById('deterrentError'),
    passwordInput: document.getElementById('passwordInput'),
    passwordError: document.getElementById('passwordError'),
    submitBtn: document.getElementById('submitBtn'),
    cancelBtn: document.getElementById('cancelBtn'),
    charCount: document.getElementById('charCount'),
    charRequired: document.getElementById('charRequired')
  };

  function init() {
    siteUrl = new URL(window.location.href).searchParams.get('site') || '';

    elements.cancelBtn.addEventListener('click', closeModal);
    elements.submitBtn.addEventListener('click', handleSubmit);
    elements.deterrentInput.addEventListener('input', updateCharCount);
    elements.deterrentInput.addEventListener('keydown', handleDeterrentKeydown);

    startUnblockRequest();
  }

  async function startUnblockRequest() {
    const response = await sendMessage({
      type: 'UNBLOCK_REQUEST',
      site: siteUrl
    });

    if (response && response.success) {
      deterrentSentence = response.deterrentSentence;
      elements.deterrentSentence.textContent = deterrentSentence;
      elements.charRequired.textContent = deterrentSentence.length;
      startDelayCountdown(response.delayMs);
    } else {
      showError(elements.deterrentError, response.error || 'Failed to start unblock process');
    }
  }

  function startDelayCountdown(delayMs) {
    let remaining = Math.floor(delayMs / 1000);
    elements.delayTimer.textContent = remaining;

    const interval = setInterval(() => {
      remaining--;
      elements.delayTimer.textContent = remaining;

      if (remaining <= 0) {
        clearInterval(interval);
        showStep('deterrent');
      }
    }, 1000);
  }

  function updateCharCount() {
    elements.charCount.textContent = elements.deterrentInput.value.length;
  }

  function handleDeterrentKeydown(e) {
    if (e.key === 'Backspace' || e.key === 'Delete') {
      const value = elements.deterrentInput.value;
      const expected = deterrentSentence.substring(0, value.length - 1);
      const typed = value.substring(0, value.length - 1);

      if (typed !== expected) {
        e.preventDefault();
        showError(elements.deterrentError, 'Backspace not allowed at this position. Please retype from the beginning.');
        elements.deterrentInput.value = '';
        updateCharCount();
      }
    }
  }

  async function handleSubmit() {
    if (currentStep === 'deterrent') {
      const typed = elements.deterrentInput.value;

      if (typed !== deterrentSentence) {
        showError(elements.deterrentError, 'Sentence does not match exactly. Please try again.');
        elements.deterrentInput.value = '';
        updateCharCount();
        return;
      }

      hideError(elements.deterrentError);
      showStep('password');
    } else if (currentStep === 'password') {
      const password = elements.passwordInput.value;

      if (!password) {
        showError(elements.passwordError, 'Please enter your password.');
        return;
      }

      elements.submitBtn.disabled = true;
      elements.submitBtn.textContent = 'Verifying...';

      const response = await sendMessage({
        type: 'UNBLOCK_VERIFY',
        password: password
      });

      if (response && response.success) {
        showStep('success');
        setTimeout(() => {
          window.location.href = siteUrl;
        }, 2000);
      } else {
        showError(elements.passwordError, response.error || 'Invalid password.');
        elements.passwordInput.value = '';
        elements.submitBtn.disabled = false;
        elements.submitBtn.textContent = 'Submit';
      }
    }
  }

  function showStep(step) {
    currentStep = step;

    elements.delayStep.classList.remove('active');
    elements.deterrentStep.classList.remove('active');
    elements.passwordStep.classList.remove('active');
    elements.successStep.classList.remove('active');

    switch (step) {
      case 'delay':
        elements.delayStep.classList.add('active');
        elements.submitBtn.style.display = 'none';
        break;
      case 'deterrent':
        elements.deterrentStep.classList.add('active');
        elements.submitBtn.style.display = 'inline-block';
        elements.submitBtn.textContent = 'Continue';
        elements.deterrentInput.focus();
        break;
      case 'password':
        elements.passwordStep.classList.add('active');
        elements.submitBtn.style.display = 'inline-block';
        elements.submitBtn.textContent = 'Submit';
        elements.submitBtn.disabled = false;
        elements.passwordInput.focus();
        break;
      case 'success':
        elements.successStep.classList.add('active');
        elements.submitBtn.style.display = 'none';
        elements.cancelBtn.style.display = 'none';
        break;
    }
  }

  function showError(element, message) {
    element.textContent = message;
    element.style.display = 'block';
  }

  function hideError(element) {
    element.style.display = 'none';
  }

  function closeModal() {
    window.close();
  }

  function sendMessage(message) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(message, (response) => {
        resolve(response);
      });
    });
  }

  init();
})();
