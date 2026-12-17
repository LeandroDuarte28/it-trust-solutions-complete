document.addEventListener('DOMContentLoaded', () => {
    /*================================================================
      1. SUPABASE INITIALIZATION (Placeholder)
    ================================================================*/
    // Substitua as strings abaixo pelas credenciais fornecidas
    // const SUPABASE_URL = 'SUPABASE_URL_AQUI';
    //const SUPABASE_KEY = 'SUPABASE_KEY_AQUI';

    const SUPABASE_URL = 'https://kcyxgolqpxyxalxoxvwp.supabase.co';
    const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtjeXhnb2xxcHh5eGFseG94dndwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgyOTMwMjQsImV4cCI6MjA5Mzg2OTAyNH0.aiSoFiffjrx2WOW-7D6cpPxwmW1iVW-sNLY5wxkkH1E';


    /*================================================================
      2. UI & SCROLL BEHAVIORS
    ================================================================*/
    // Mobile Menu Toggle
    const mobileMenu = document.getElementById('mobile-menu');
    const navMenu = document.querySelector('.nav-menu');
    const navLinks = document.querySelectorAll('.nav-link');

    mobileMenu.addEventListener('click', () => {
        mobileMenu.classList.toggle('is-active');
        navMenu.classList.toggle('active');
    });

    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            mobileMenu.classList.remove('is-active');
            navMenu.classList.remove('active');
        });
    });

    // Navbar scroll effect
    window.addEventListener('scroll', () => {
        const navbar = document.querySelector('.navbar');
        if (window.scrollY > 50) {
            navbar.style.boxShadow = '0 4px 6px rgba(0,0,0,0.1)';
        } else {
            navbar.style.boxShadow = '0 2px 4px rgba(0,0,0,0.05)';
        }
    });

    // Scroll Animations (Intersection Observer)
    const observerOptions = {
        threshold: 0.2,
        rootMargin: "0px 0px -50px 0px"
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                // Number Counter Animation
                if (entry.target.classList.contains('stats-container')) {
                    startCounters();
                }
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    document.querySelectorAll('.slide-in-left, .slide-in-right, .stats-container').forEach(el => {
        observer.observe(el);
    });

    // Number Counter function
    let countersStarted = false;
    function startCounters() {
        if (countersStarted) return;
        countersStarted = true;
        const counters = document.querySelectorAll('.counter');
        const speed = 200;

        counters.forEach(counter => {
            const updateCount = () => {
                const target = +counter.getAttribute('data-target');
                const count = +counter.innerText;
                const inc = target / speed;

                if (count < target) {
                    counter.innerText = Math.ceil(count + inc);
                    setTimeout(updateCount, 10);
                } else {
                    counter.innerText = target;
                }
            };
            updateCount();
        });
    }

    /*================================================================
      3. INPUT MASKS
    ================================================================*/
    const phoneInputs = document.querySelectorAll('.phone-mask');
    const cnpjInputs = document.querySelectorAll('.cnpj-mask');

    phoneInputs.forEach(input => {
        input.addEventListener('input', function (e) {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 11) value = value.slice(0, 11);
            if (value.length > 2) {
                value = `(${value.slice(0, 2)}) ${value.slice(2)}`;
            }
            if (value.length > 10) {
                value = `${value.slice(0, 10)}-${value.slice(10)}`;
            }
            e.target.value = value;
        });
    });

    cnpjInputs.forEach(input => {
        input.addEventListener('input', function (e) {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 14) value = value.slice(0, 14);
            if (value.length > 2) value = value.replace(/^(\d{2})(\d)/, '$1.$2');
            if (value.length > 6) value = value.replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3');
            if (value.length > 10) value = value.replace(/\.(\d{3})(\d)/, '.$1/$2');
            if (value.length > 15) value = value.replace(/(\d{4})(\d)/, '$1-$2');
            e.target.value = value;
        });
    });

    /*================================================================
      4. WIZARD LOGIC
    ================================================================*/
    const wizardModal = document.getElementById('wizard-modal');
    const btnOpenWizard = document.getElementById('btn-open-wizard');
    const btnCloseWizard = document.getElementById('close-wizard');
    const btnFinishWizard = document.getElementById('btn-finish-wizard');

    let currentStep = 1;
    const totalSteps = 4;

    // Open/Close Modal
    btnOpenWizard.addEventListener('click', () => {
        wizardModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    });

    const closeModal = () => {
        wizardModal.classList.remove('active');
        document.body.style.overflow = 'auto';
    };

    btnCloseWizard.addEventListener('click', closeModal);
    btnFinishWizard.addEventListener('click', () => {
        closeModal();
        setTimeout(() => location.reload(), 500); // Reload to clear form
    });

    // Navigation buttons
    const nextButtons = document.querySelectorAll('.btn-next');
    const prevButtons = document.querySelectorAll('.btn-prev');

    nextButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            if (validateStep(currentStep)) {
                currentStep++;
                updateWizard();
            }
        });
    });

    prevButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            currentStep--;
            updateWizard();
        });
    });

    // Character counter
    const wProblema = document.getElementById('w_problema');
    const charCount = document.getElementById('char-count');
    wProblema.addEventListener('input', () => {
        charCount.innerText = wProblema.value.length;
        if (wProblema.value.length >= 100) {
            charCount.style.color = 'var(--success-color)';
        } else {
            charCount.style.color = 'var(--text-muted)';
        }
    });

    function validateStep(step) {
        let isValid = true;

        if (step === 1) {
            const empresa = document.getElementById('w_empresa').value.trim();
            const contato = document.getElementById('w_nome_contato').value.trim();
            if (!empresa || !contato) {
                alert("Por favor, preencha os campos obrigatórios (Nome da Empresa e Nome do Contato).");
                isValid = false;
            }
        }

        if (step === 2) {
            const problema = document.getElementById('w_problema').value.trim();
            if (problema.length < 100) {
                alert("Por favor, descreva o problema com pelo menos 100 caracteres.");
                isValid = false;
            }
        }

        return isValid;
    }

    function updateWizard() {
        // Update Progress Bar
        const progressPercentage = ((currentStep - 1) / (totalSteps - 1)) * 100;
        document.getElementById('progress-bar').style.setProperty('--progress', `${progressPercentage}%`);

        // Update Steps display
        wizardModal.querySelectorAll('.step-content').forEach((stepEl, index) => {
            if (index + 1 === currentStep) {
                stepEl.classList.add('active');
            } else {
                stepEl.classList.remove('active');
            }
        });

        // Update Circles
        wizardModal.querySelectorAll('.circle').forEach((circle, index) => {
            const stepNum = index + 1;
            circle.classList.remove('active', 'completed');
            if (stepNum === currentStep) {
                circle.classList.add('active');
            } else if (stepNum < currentStep) {
                circle.classList.add('completed');
                circle.innerHTML = '<i class="fa-solid fa-check"></i>';
            } else {
                circle.innerHTML = stepNum;
            }
        });

        // Generate Summary before Step 4
        if (currentStep === 4) {
            generateSummary();
        }
    }

    function generateSummary() {
        const summaryContent = document.getElementById('summary-content');

        // Collect data
        const empresa = document.getElementById('w_empresa').value || '-';
        const contato = document.getElementById('w_nome_contato').value || '-';
        const segmento = document.getElementById('w_segmento').value || '-';
        const dashboard = document.getElementById('w_dashboard').checked ? 'Sim' : 'Não';

        const tiposNodes = document.querySelectorAll('input[name="w_tipo_solucao"]:checked');
        const tiposArr = Array.from(tiposNodes).map(n => n.value);
        const tiposStr = tiposArr.length > 0 ? tiposArr.join(', ') : 'Nenhum selecionado';

        summaryContent.innerHTML = `
            <div class="summary-item"><strong>Empresa:</strong> ${empresa}</div>
            <div class="summary-item"><strong>Contato:</strong> ${contato}</div>
            <div class="summary-item"><strong>Segmento:</strong> ${segmento}</div>
            <div class="summary-item"><strong>Dashboard/Relatórios:</strong> ${dashboard}</div>
            <div class="summary-item"><strong>Tipos de Solução:</strong> ${tiposStr}</div>
        `;
    }

    /*================================================================
      5. FORM SUBMISSIONS
    ================================================================*/

    // Contato Form Mock
    document.getElementById('contact-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const btn = e.target.querySelector('button');
        btn.classList.add('btn-loading');

        setTimeout(() => {
            btn.classList.remove('btn-loading');
            document.getElementById('contact-msg').innerHTML = '<span class="text-success" style="color: var(--success-color);">Mensagem enviada com sucesso!</span>';
            e.target.reset();
            setTimeout(() => {
                document.getElementById('contact-msg').innerHTML = '';
            }, 3000);
        }, 1500);
    });

    // Wizard Submission
    document.getElementById('wizard-form').addEventListener('submit', async (e) => {
        e.preventDefault();

        // Final validation
        if (!document.getElementById('w_confirmo').checked) {
            const err = document.getElementById('wizard-error');
            err.style.display = 'block';
            err.innerText = "Você precisa confirmar as informações.";
            return;
        }
        document.getElementById('wizard-error').style.display = 'none';

        const btnSubmit = document.getElementById('btn-submit-wizard');
        btnSubmit.classList.add('btn-loading');
        btnSubmit.disabled = true;

        // Generate Protocol (ANO+MES+ID_Aleatorio)
        const date = new Date();
        const ano = date.getFullYear();
        const mes = String(date.getMonth() + 1).padStart(2, '0');
        const randomId = Math.floor(1000 + Math.random() * 9000);
        const protocolo = `${ano}${mes}-${randomId}`;

        // Collect all data
        const data = {
            empresa: document.getElementById('w_empresa').value.trim(),
            cnpj: document.getElementById('w_cnpj').value.trim(),
            contato: document.getElementById('w_nome_contato').value.trim(),
            celular: document.getElementById('w_celular').value.trim(),
            segmento: document.getElementById('w_segmento').value.trim(),
            problema: document.getElementById('w_problema').value.trim(),
            funcionalidades: document.getElementById('w_funcionalidades').value.trim(),
            regras: document.getElementById('w_regras').value.trim(),
            tipo_solucao: Array.from(document.querySelectorAll('input[name="w_tipo_solucao"]:checked')).map(el => el.value).join(', '),
            protocolo: protocolo
        };

        try {
            // Endpoint REST direto com chave no header e na URL (garante autenticacao em qualquer cenario)
            const endpoint = `${SUPABASE_URL}/rest/v1/orcamentos?apikey=${SUPABASE_KEY}`;
            
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Authorization': `Bearer ${SUPABASE_KEY}`,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=minimal'
                },
                body: JSON.stringify(data)
            });

            if (!res.ok) {
                const errBody = await res.json().catch(() => ({}));
                console.error('Erro retornado pelo Supabase:', res.status, errBody);
                throw new Error(errBody.message || `Erro ${res.status}`);
            }

            // Show Success State
            wizardModal.querySelectorAll('.step-content').forEach(el => el.classList.remove('active'));
            document.getElementById('step-success').classList.add('active');
            document.getElementById('protocol-number').innerText = protocolo;

        } catch (error) {
            console.error('Erro ao salvar proposta:', error);
            const err = document.getElementById('wizard-error');
            err.style.display = 'block';
            err.innerText = error.message ? `Erro ao enviar solicitação: ${error.message}` : "Erro ao enviar solicitação. Tente novamente mais tarde.";
        } finally {
            btnSubmit.classList.remove('btn-loading');
            btnSubmit.disabled = false;
        }
    });

    /*================================================================
      6. FORMULÁRIO DE INTERESSE — SISTEMA DE GESTÃO (ERP)
    ================================================================*/
    const erpModal = document.getElementById('erp-modal');
    const erpForm = document.getElementById('erp-form');

    if (erpModal && erpForm) {
        const erpTriggers = document.querySelectorAll('[data-open-erp]');
        const btnCloseErp = document.getElementById('close-erp');
        const btnFinishErp = document.getElementById('btn-finish-erp');
        const btnToggleAllModulos = document.getElementById('btn-toggle-all-modulos');
        const erpRamoSelect = document.getElementById('e_ramo');
        const groupRamoOutro = document.getElementById('group_e_ramo_outro');
        const groupSistemaAtual = document.getElementById('group_e_sistema_atual');
        const radioUtilizaInputs = document.querySelectorAll('input[name="e_utiliza_sistema"]');

        let erpStep = 1;
        const erpTotalSteps = 3;

        function setFieldError(inputId, errorId, message) {
            const errEl = document.getElementById(errorId);
            const inputEl = document.getElementById(inputId);
            if (errEl) errEl.textContent = message || '';
            if (inputEl) {
                if (message) inputEl.classList.add('input-error');
                else inputEl.classList.remove('input-error');
            }
        }

        function clearErpErrors() {
            erpForm.querySelectorAll('.field-error').forEach(el => { el.textContent = ''; });
            erpForm.querySelectorAll('.input-error').forEach(el => { el.classList.remove('input-error'); });
            const errBanner = document.getElementById('erp-error');
            if (errBanner) errBanner.style.display = 'none';
        }

        // Validação matemática completa de CNPJ (dígitos verificadores)
        function isValidCNPJ(cnpjStr) {
            const digits = String(cnpjStr || '').replace(/\D/g, '');
            if (digits.length !== 14) return false;
            if (/^(\d)\1{13}$/.test(digits)) return false;

            const calcDigit = (base, weights) => {
                let sum = 0;
                for (let i = 0; i < weights.length; i++) {
                    sum += parseInt(base[i], 10) * weights[i];
                }
                const rem = sum % 11;
                return rem < 2 ? 0 : 11 - rem;
            };

            const d1 = calcDigit(digits.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
            const d2 = calcDigit(digits.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
            return d1 === parseInt(digits[12], 10) && d2 === parseInt(digits[13], 10);
        }

        // Validação de celular brasileiro: DDD válido (11-99) + 9º dígito + sem repetição
        function isValidBrazilianMobile(phoneStr) {
            const digits = String(phoneStr || '').replace(/\D/g, '');
            if (digits.length !== 11) return false;
            const ddd = parseInt(digits.slice(0, 2), 10);
            if (ddd < 11 || ddd > 99) return false;
            if (digits[2] !== '9') return false;
            if (/^(\d)\1{8}$/.test(digits.slice(2))) return false;
            return true;
        }

        function isValidPersonName(nameStr) {
            const cleaned = nameStr.trim();
            if (cleaned.length < 3) return false;
            if (/^\d+$/.test(cleaned)) return false;
            return /^[A-Za-zÀ-ÖØ-öø-ÿ\s'.-]+$/.test(cleaned);
        }

        function isValidEmail(emailStr) {
            const cleaned = String(emailStr || '').trim();
            if (cleaned.length < 5 || cleaned.length > 150) return false;
            return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned);
        }

        function resetErpForm() {
            erpForm.reset();
            erpStep = 1;
            clearErpErrors();
            groupRamoOutro.style.display = 'none';
            groupSistemaAtual.style.display = 'none';
            document.querySelectorAll('#group_e_utiliza_sistema .radio-card').forEach(c => c.classList.remove('selected'));
            if (btnToggleAllModulos) btnToggleAllModulos.textContent = 'Selecionar todos';
            updateErpWizard();
        }

        function openErpModal(e) {
            if (e) e.preventDefault();
            mobileMenu.classList.remove('is-active');
            navMenu.classList.remove('active');
            erpModal.classList.add('active');
            erpModal.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';
        }

        function closeErpModal() {
            erpModal.classList.remove('active');
            erpModal.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = 'auto';
        }

        erpTriggers.forEach(btn => btn.addEventListener('click', openErpModal));

        // Abertura automática por link direto (/sistema-gestao, #sistema-gestao ou ?form=gestao)
        const checkErpDeepLink = () => {
            const pathClean = window.location.pathname.replace(/\/+$/, '').toLowerCase();
            const hashClean = window.location.hash.toLowerCase();
            const params = new URLSearchParams(window.location.search);
            const formParam = (params.get('form') || '').toLowerCase();

            if (
                pathClean === '/sistema-gestao' ||
                hashClean === '#sistema-gestao' ||
                params.has('sistema-gestao') ||
                formParam === 'gestao' ||
                formParam === 'sistema-gestao'
            ) {
                openErpModal();
            }
        };
        checkErpDeepLink();
        window.addEventListener('hashchange', checkErpDeepLink);

        btnCloseErp.addEventListener('click', closeErpModal);
        erpModal.addEventListener('click', (e) => {
            if (e.target === erpModal) closeErpModal();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && erpModal.classList.contains('active')) {
                closeErpModal();
            }
        });
        btnFinishErp.addEventListener('click', () => {
            closeErpModal();
            setTimeout(resetErpForm, 300);
        });

        // Campos condicionais: Ramo "Outro" e "Já utiliza sistema?"
        erpRamoSelect.addEventListener('change', () => {
            const isOutro = erpRamoSelect.value === 'Outro';
            groupRamoOutro.style.display = isOutro ? 'block' : 'none';
            setFieldError('e_ramo', 'err_e_ramo', '');
            if (!isOutro) {
                document.getElementById('e_ramo_outro').value = '';
                setFieldError('e_ramo_outro', 'err_e_ramo_outro', '');
            }
        });

        radioUtilizaInputs.forEach(radio => {
            radio.addEventListener('change', () => {
                document.querySelectorAll('#group_e_utiliza_sistema .radio-card').forEach(card => {
                    card.classList.toggle('selected', card.contains(radio) && radio.checked);
                });
                const usesSystem = radio.value === 'Sim' && radio.checked;
                groupSistemaAtual.style.display = usesSystem ? 'block' : 'none';
                setFieldError('group_e_utiliza_sistema', 'err_e_utiliza_sistema', '');
                if (!usesSystem) {
                    document.getElementById('e_sistema_atual').value = '';
                    setFieldError('e_sistema_atual', 'err_e_sistema_atual', '');
                }
            });
        });

        // Selecionar / Desmarcar todos os módulos
        if (btnToggleAllModulos) {
            btnToggleAllModulos.addEventListener('click', () => {
                const boxes = Array.from(document.querySelectorAll('input[name="e_modulos"]'));
                const allChecked = boxes.every(b => b.checked);
                boxes.forEach(b => { b.checked = !allChecked; });
                btnToggleAllModulos.textContent = allChecked ? 'Selecionar todos' : 'Limpar seleção';
                setFieldError('group_e_modulos', 'err_e_modulos', '');
            });
        }

        // Limpar erro inline ao digitar/alterar cada campo
        ['e_empresa', 'e_cnpj', 'e_contato', 'e_celular', 'e_email', 'e_ramo_outro', 'e_sistema_atual', 'e_funcionarios'].forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('input', () => setFieldError(id, `err_${id}`, ''));
            }
        });
        document.querySelectorAll('input[name="e_modulos"]').forEach(cb => {
            cb.addEventListener('change', () => setFieldError('group_e_modulos', 'err_e_modulos', ''));
        });
        document.getElementById('e_confirmo').addEventListener('change', () => {
            setFieldError('e_confirmo', 'err_e_confirmo', '');
        });

        // Bloquear entrada de caracteres inválidos em quantidade de funcionários (apenas inteiros positivos)
        const funcInput = document.getElementById('e_funcionarios');
        funcInput.addEventListener('keydown', (e) => {
            if (['e', 'E', '+', '-', '.', ','].includes(e.key)) {
                e.preventDefault();
            }
        });

        function validateErpStep(step) {
            clearErpErrors();
            let firstInvalid = null;
            const fail = (inputId, errorId, msg) => {
                setFieldError(inputId, errorId, msg);
                if (!firstInvalid) firstInvalid = document.getElementById(inputId);
            };

            if (step === 1) {
                const empresa = document.getElementById('e_empresa').value.trim();
                const cnpj = document.getElementById('e_cnpj').value.trim();
                const contato = document.getElementById('e_contato').value.trim();
                const celular = document.getElementById('e_celular').value.trim();
                const email = document.getElementById('e_email').value.trim();

                if (empresa.length < 2 || /^\d+$/.test(empresa)) {
                    fail('e_empresa', 'err_e_empresa', 'Informe o nome da empresa (mínimo de 2 caracteres).');
                }
                if (!isValidCNPJ(cnpj)) {
                    fail('e_cnpj', 'err_e_cnpj', 'Informe um CNPJ válido no formato 00.000.000/0000-00.');
                }
                if (!isValidPersonName(contato)) {
                    fail('e_contato', 'err_e_contato', 'Informe um nome de contato válido (mínimo de 3 letras).');
                }
                if (!isValidBrazilianMobile(celular)) {
                    fail('e_celular', 'err_e_celular', 'Informe um WhatsApp válido com DDD e 9º dígito: (00) 90000-0000.');
                }
                if (!isValidEmail(email)) {
                    fail('e_email', 'err_e_email', 'Informe um e-mail de contato válido (ex: gestor@empresa.com.br).');
                }
            }

            if (step === 2) {
                const ramo = erpRamoSelect.value;
                const ramoOutro = document.getElementById('e_ramo_outro').value.trim();
                const utilizaRadio = document.querySelector('input[name="e_utiliza_sistema"]:checked');
                const sistemaAtual = document.getElementById('e_sistema_atual').value.trim();
                const modulos = document.querySelectorAll('input[name="e_modulos"]:checked');
                const funcRaw = funcInput.value.trim();
                const funcNum = Number(funcRaw);

                if (!ramo) {
                    fail('e_ramo', 'err_e_ramo', 'Selecione o ramo de atividade da empresa.');
                } else if (ramo === 'Outro' && ramoOutro.length < 3) {
                    fail('e_ramo_outro', 'err_e_ramo_outro', 'Descreva o ramo de atividade (mínimo de 3 caracteres).');
                }

                if (!utilizaRadio) {
                    fail('group_e_utiliza_sistema', 'err_e_utiliza_sistema', 'Informe se a empresa já utiliza algum sistema.');
                } else if (utilizaRadio.value === 'Sim' && sistemaAtual.length < 2) {
                    fail('e_sistema_atual', 'err_e_sistema_atual', 'Informe qual sistema é utilizado atualmente.');
                }

                if (modulos.length === 0) {
                    fail('group_e_modulos', 'err_e_modulos', 'Selecione pelo menos 1 módulo que deseja controlar.');
                }

                if (!funcRaw || !Number.isInteger(funcNum) || funcNum < 1 || funcNum > 100000) {
                    fail('e_funcionarios', 'err_e_funcionarios', 'Informe um número inteiro válido de funcionários (entre 1 e 100.000).');
                }
            }

            if (firstInvalid && typeof firstInvalid.focus === 'function') {
                firstInvalid.focus();
            }
            return !firstInvalid;
        }

        function escapeHtmlText(str) {
            return String(str || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        function getErpFormData() {
            const ramoSelecionado = erpRamoSelect.value === 'Outro'
                ? document.getElementById('e_ramo_outro').value.trim()
                : erpRamoSelect.value;
            const utilizaRadio = document.querySelector('input[name="e_utiliza_sistema"]:checked');
            const utilizaSistema = utilizaRadio ? utilizaRadio.value === 'Sim' : false;
            const sistemaAtual = utilizaSistema ? document.getElementById('e_sistema_atual').value.trim() : null;
            const modulos = Array.from(document.querySelectorAll('input[name="e_modulos"]:checked')).map(cb => cb.value);

            return {
                empresa: document.getElementById('e_empresa').value.trim(),
                cnpj: document.getElementById('e_cnpj').value.trim(),
                contato: document.getElementById('e_contato').value.trim(),
                email_contato: document.getElementById('e_email').value.trim().toLowerCase(),
                celular: document.getElementById('e_celular').value.trim(),
                ramo_atividade: ramoSelecionado,
                utiliza_sistema: utilizaSistema,
                sistema_atual: sistemaAtual,
                modulos_interesse: modulos,
                qtd_funcionarios: parseInt(funcInput.value.trim(), 10),
                aceita_comunicacoes: document.getElementById('e_aceita_comunicacoes').checked
            };
        }

        function generateErpSummary() {
            const summary = document.getElementById('erp-summary-content');
            const d = getErpFormData();
            const sistemaLabel = d.utiliza_sistema
                ? `Sim (${escapeHtmlText(d.sistema_atual)})`
                : 'Não utiliza sistema atualmente';

            summary.innerHTML = `
                <div class="summary-item"><strong>Empresa:</strong> ${escapeHtmlText(d.empresa)}</div>
                <div class="summary-item"><strong>CNPJ:</strong> ${escapeHtmlText(d.cnpj)}</div>
                <div class="summary-item"><strong>Contato:</strong> ${escapeHtmlText(d.contato)} • <strong>WhatsApp:</strong> ${escapeHtmlText(d.celular)}</div>
                <div class="summary-item"><strong>E-mail:</strong> ${escapeHtmlText(d.email_contato)}</div>
                <div class="summary-item"><strong>Ramo de Atividade:</strong> ${escapeHtmlText(d.ramo_atividade)}</div>
                <div class="summary-item"><strong>Já utiliza sistema:</strong> ${sistemaLabel}</div>
                <div class="summary-item"><strong>Usuários previstos:</strong> ${d.qtd_funcionarios} funcionário(s)</div>
                <div class="summary-item"><strong>Módulos de Interesse (${d.modulos_interesse.length}):</strong> ${escapeHtmlText(d.modulos_interesse.join(' • '))}</div>
            `;
        }

        function updateErpWizard() {
            const pct = ((erpStep - 1) / (erpTotalSteps - 1)) * 100;
            document.getElementById('erp-progress-bar').style.setProperty('--progress', `${pct}%`);

            erpModal.querySelectorAll('.step-content').forEach(el => el.classList.remove('active'));
            const activeStep = document.getElementById(`erp-step-${erpStep}`);
            if (activeStep) activeStep.classList.add('active');

            erpModal.querySelectorAll('[data-erp-step]').forEach((circle, idx) => {
                const num = idx + 1;
                circle.classList.remove('active', 'completed');
                if (num === erpStep) {
                    circle.classList.add('active');
                    circle.innerHTML = num;
                } else if (num < erpStep) {
                    circle.classList.add('completed');
                    circle.innerHTML = '<i class="fa-solid fa-check"></i>';
                } else {
                    circle.innerHTML = num;
                }
            });

            if (erpStep === 3) {
                generateErpSummary();
            }
        }

        erpModal.querySelectorAll('.erp-btn-next').forEach(btn => {
            btn.addEventListener('click', () => {
                if (validateErpStep(erpStep)) {
                    erpStep++;
                    updateErpWizard();
                }
            });
        });

        erpModal.querySelectorAll('.erp-btn-prev').forEach(btn => {
            btn.addEventListener('click', () => {
                erpStep--;
                updateErpWizard();
            });
        });

        erpForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!validateErpStep(1)) { erpStep = 1; updateErpWizard(); validateErpStep(1); return; }
            if (!validateErpStep(2)) { erpStep = 2; updateErpWizard(); validateErpStep(2); return; }

            if (!document.getElementById('e_confirmo').checked) {
                setFieldError('e_confirmo', 'err_e_confirmo', 'Você precisa confirmar as informações antes de enviar.');
                return;
            }

            const errBanner = document.getElementById('erp-error');
            errBanner.style.display = 'none';

            const btnSubmit = document.getElementById('btn-submit-erp');
            btnSubmit.classList.add('btn-loading');
            btnSubmit.disabled = true;

            const now = new Date();
            const ano = now.getFullYear();
            const mes = String(now.getMonth() + 1).padStart(2, '0');
            const randomId = Math.floor(1000 + Math.random() * 9000);
            const protocolo = `ERP-${ano}${mes}-${randomId}`;

            const payload = {
                ...getErpFormData(),
                protocolo
            };

            try {
                let resJson = null;
                const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';

                if (isHttp) {
                    const apiRes = await fetch('/api/erp-interest', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                    resJson = await apiRes.json().catch(() => ({}));

                    if (!apiRes.ok) {
                        throw new Error(resJson.error || `Erro ${apiRes.status}`);
                    }
                } else {
                    const endpoint = `${SUPABASE_URL}/rest/v1/interesse_sistema_gestao?apikey=${SUPABASE_KEY}`;
                    const res = await fetch(endpoint, {
                        method: 'POST',
                        headers: {
                            'apikey': SUPABASE_KEY,
                            'Authorization': `Bearer ${SUPABASE_KEY}`,
                            'Content-Type': 'application/json',
                            'Prefer': 'return=minimal'
                        },
                        body: JSON.stringify(payload)
                    });

                    if (!res.ok) {
                        const errBody = await res.json().catch(() => ({}));
                        if (res.status === 404 || errBody.code === 'PGRST205') {
                            throw new Error('Tabela "interesse_sistema_gestao" ainda não criada no Supabase. Execute a migration SQL 20261217_create_interesse_sistema_gestao.sql.');
                        }
                        throw new Error(errBody.message || `Erro ${res.status}`);
                    }
                    resJson = { protocolo, emailSent: false };
                }

                erpModal.querySelectorAll('.step-content').forEach(el => el.classList.remove('active'));
                document.getElementById('erp-step-success').classList.add('active');
                document.getElementById('erp-protocol-number').textContent = resJson.protocolo || protocolo;

                const sentEmailEl = document.getElementById('erp-sent-email');
                if (sentEmailEl) sentEmailEl.textContent = payload.email_contato;

                const noteEl = document.getElementById('erp-success-note');
                if (noteEl && resJson.emailSent === false && resJson.emailWarning) {
                    noteEl.innerHTML = `Interesse salvo com sucesso! <strong>Dentro de alguns dias você receberá em ${escapeHtmlText(payload.email_contato)} as informações para acesso ao sistema.</strong>`;
                    console.warn('Aviso no envio de e-mail ao cliente:', resJson.emailWarning);
                }
            } catch (error) {
                errBanner.style.display = 'block';
                errBanner.textContent = error.message
                    ? `Não foi possível registrar o interesse: ${error.message}`
                    : 'Erro ao registrar interesse. Tente novamente em instantes.';
            } finally {
                btnSubmit.classList.remove('btn-loading');
                btnSubmit.disabled = false;
            }
        });
    }

});
