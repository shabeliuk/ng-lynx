require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

# Lynx Autolink reads this name with a regular expression, so keep it a plain string.
Pod::Spec.new do |s|
  s.name = 'NgLynxSecureStorage'
  s.version = package['version']
  s.summary = 'Keychain storage for ng-lynx apps, optionally behind Face ID or Touch ID'
  s.homepage = package['homepage']
  s.license = { :type => 'Apache-2.0', :file => '../LICENSE' }
  s.author = 'ng-lynx'
  s.source = { :git => 'https://github.com/shabeliuk/ng-lynx.git', :tag => "v#{s.version}" }
  s.ios.deployment_target = '12.0'

  s.source_files = 'src/**/*.{h,m}'
  s.frameworks = 'LocalAuthentication', 'Security'
  s.requires_arc = true
  s.dependency 'Lynx', '>= 4.0'
end
