mock_provider "aws" {}

run "names_carry_the_environment" {
  command = plan

  variables {
    env = "dev"
  }

  assert {
    condition     = module.dataset["raw"].bucket == "brewline-dev-raw"
    error_message = "The raw bucket has the wrong name."
  }
}

run "a_typo_is_refused" {
  command = plan

  variables {
    env = "prd"
  }

  expect_failures = [var.env]
}
