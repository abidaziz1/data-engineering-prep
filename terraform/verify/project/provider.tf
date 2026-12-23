terraform {
  required_version = ">= 1.11"
  required_providers {
    aws    = { source = "hashicorp/aws", version = "~> 6.0" }
    random = { source = "hashicorp/random", version = "~> 3.0" }
  }
}

# These settings point the provider at moto, an AWS emulator on this computer.
# For a real account, keep the region and delete everything under it.
provider "aws" {
  region                      = "eu-west-2"
  access_key                  = "test"
  secret_key                  = "test"
  skip_credentials_validation = true
  skip_metadata_api_check     = true
  s3_use_path_style           = true
  http_proxy                  = "http://127.0.0.1:5000"
  https_proxy                 = ""
  endpoints {
    glue           = "http://127.0.0.1:5000"
    iam            = "http://127.0.0.1:5000"
    s3             = "http://127.0.0.1:5000"
    s3control      = "http://127.0.0.1:5000"
    secretsmanager = "http://127.0.0.1:5000"
    sts            = "http://127.0.0.1:5000"
  }
}
