// Own build pipeline. The Jenkins agent needs Docker with Compose v2
// and Node 22. Secrets never enter the image or the build log: Jenkins
// credentials are passed to scripts/run.sh at deploy time, which moves
// them into Vault and records only SHA-256 fingerprints in .env.
pipeline {
  agent any

  parameters {
    choice(name: 'DEPLOY_TARGET', choices: ['none', 'local', 'vps'],
           description: 'Where to deploy after a green build')
    string(name: 'DOMAIN', defaultValue: '',
           description: 'VPS domain, for example example.com')
    string(name: 'ACME_EMAIL', defaultValue: '',
           description: 'Email for Lets Encrypt on the VPS')
    booleanParam(name: 'PUSH_IMAGE', defaultValue: false,
                 description: 'Push the image to REGISTRY')
    string(name: 'REGISTRY', defaultValue: '',
           description: 'Registry prefix, for example ghcr.io/mareanalitica')
  }

  environment {
    IMAGE_NAME = 'whatsapp-local-agent'
    IMAGE_TAG = "${env.BUILD_NUMBER}-${env.GIT_COMMIT?.take(7) ?: 'dev'}"
  }

  options {
    timestamps()
    disableConcurrentBuilds()
  }

  stages {
    stage('Checkout') {
      steps { checkout scm }
    }

    stage('Validate') {
      steps {
        sh 'bash -n scripts/run.sh'
        sh 'bash scripts/run.sh check'
        sh 'npm ci'
        sh 'npm run typecheck'
        sh 'npm run build'
      }
    }

    stage('Secret fingerprints') {
      // Hashes only. A fingerprint proves which secret version a build
      // deployed with, without putting the value in Jenkins artifacts.
      steps {
        sh '''
          mkdir -p build
          : > build/secret-fingerprints.txt
          for name in OPENAI_API_KEY LANGFUSE_SECRET_KEY EVOGO_API_KEY; do
            value="$(printenv "$name" || true)"
            if [ -n "$value" ]; then
              printf '%s %s\n' "$name" \
                "$(printf '%s' "$value" | sha256sum | cut -d' ' -f1)" \
                >> build/secret-fingerprints.txt
            fi
          done
          echo "image ${IMAGE_NAME}:${IMAGE_TAG}" >> build/secret-fingerprints.txt
        '''
        archiveArtifacts artifacts: 'build/secret-fingerprints.txt',
                         allowEmptyArchive: true
      }
    }

    stage('Docker build') {
      steps {
        sh 'docker build -t ${IMAGE_NAME}:${IMAGE_TAG} -t ${IMAGE_NAME}:local .'
        sh 'docker image inspect ${IMAGE_NAME}:${IMAGE_TAG} --format "{{.Id}}"'
      }
    }

    stage('Push image') {
      when { expression { params.PUSH_IMAGE && params.REGISTRY } }
      steps {
        sh '''
          docker tag ${IMAGE_NAME}:${IMAGE_TAG} ${REGISTRY}/${IMAGE_NAME}:${IMAGE_TAG}
          docker push ${REGISTRY}/${IMAGE_NAME}:${IMAGE_TAG}
        '''
      }
    }

    stage('Deploy') {
      when { expression { params.DEPLOY_TARGET != 'none' } }
      steps {
        input message: "Deploy ${IMAGE_NAME}:${IMAGE_TAG} to ${params.DEPLOY_TARGET}?",
              ok: 'Deploy'
        // Optional Jenkins secret-text credentials. Create them only if
        // you want Jenkins to seed Vault; otherwise fill .env on target.
        withCredentials([
          string(credentialsId: 'openai-api-key', variable: 'OPENAI_API_KEY'),
          string(credentialsId: 'owner-whatsapp-number', variable: 'OWNER_WHATSAPP_NUMBER'),
        ]) {
          sh '''
            export APP_IMAGE="${IMAGE_NAME}:${IMAGE_TAG}"
            export SKIP_BUILD=1
            if [ "${DEPLOY_TARGET}" = "vps" ]; then
              bash scripts/run.sh vps --domain "${DOMAIN}" --email "${ACME_EMAIL}"
            else
              bash scripts/run.sh local
            fi
          '''
        }
      }
    }
  }

  post {
    always {
      sh 'docker image rm ${IMAGE_NAME}:${IMAGE_TAG} || true'
    }
  }
}
